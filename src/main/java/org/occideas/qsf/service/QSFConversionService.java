package org.occideas.qsf.service;

import org.apache.commons.lang3.StringUtils;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.occideas.config.QualtricsConfig;
import org.occideas.entity.*;
import org.occideas.exceptions.GenericException;
import org.occideas.module.service.ModuleService;
import org.occideas.node.dao.NodeDao;
import org.occideas.qsf.*;
import org.occideas.qsf.dao.NodeQSFDao;
import org.occideas.qsf.dao.QSFQuestionMapperDao;
import org.occideas.qsf.payload.*;
import org.occideas.qsf.request.SurveyCreateRequest;
import org.occideas.qsf.response.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.ws.rs.core.Response;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;

@Transactional
@Service
public class QSFConversionService {

    private final Logger log = LogManager.getLogger(this.getClass());
    static final String AMRID_FIELD = "AMRID";

    @Autowired
    private NodeDao nodeDao;
    @Autowired
    private IQSFClient iqsfClient;
    @Autowired
    private NodeQSFDao nodeQSFDao;
    @Autowired
    @Lazy
    private ModuleService moduleService;
    @Autowired
    private QualtricsConfig qualtricsConfig;
    @Autowired
    private QSFQuestionMapperDao qsfQuestionMapperDao;

    private final Configuration configuration = new Configuration("UseText");

    public String uploadQSF(JobModule jobModule, List<String> filterIds) {
        return uploadQSF(jobModule, filterIds, false);
    }

    /** Thrown when a replace is refused because an existing survey has (or may have) recorded responses. */
    public static class SurveyHasResponsesException extends GenericException {
        public SurveyHasResponsesException(String message) {
            super(message);
        }
    }

    /** Full (unfiltered) export of one module, committed on its own so a batch can carry on after a failure. */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
    public String exportModule(long idNode, boolean replaceExisting) {
        Node node = nodeDao.getNode(idNode);
        if (!(node instanceof JobModule)) {
            throw new GenericException("Node " + idNode + " is not a module");
        }
        return uploadQSF((JobModule) node, Collections.emptyList(), replaceExisting);
    }

    public String uploadQSF(JobModule jobModule, List<String> filterIds, boolean replaceExisting) {
        if (replaceExisting) {
            deleteExistingSurveys(jobModule.getName());
        }
        SurveyCreateResult surveyCreateResult = createSurvey(jobModule, jobModule.getName());
        if (Objects.isNull(surveyCreateResult)) {
            String message = "Error: SurveyCreateResult is null from qualtrics survey during creation of survey";
            log.error(message);
            throw new GenericException(message);
        }
        String surveyId = surveyCreateResult.getSurveyId();
        qsfQuestionMapperDao.deleteBySurveyId(surveyId);
        String blockId = surveyCreateResult.getDefaultBlockId();
        if (Objects.isNull(filterIds) || filterIds.isEmpty()) {
            createQuestions(jobModule.getChildNodes(), surveyId, null, null);
        } else {
            createQuestions(filterIds, jobModule.getChildNodes(), surveyId, null, null);
        }

        GetBlockElementResult getBlockElementResult = getBlock(surveyId, blockId);
        createPageBreaks(getBlockElementResult);
        iqsfClient.updateBlock(surveyId, blockId, getBlockElementResult);
        // Capture ?AMRID=<ref>-J<n> from the survey link; the response import matches participants on it.
        iqsfClient.ensureEmbeddedDataField(surveyId, AMRID_FIELD);
        /*final Response surveyOptions = iqsfClient.getSurveyOptions(surveyId);
        log.info("Current survey options {}", surveyOptions);
        SurveyOptionResponse options = (SurveyOptionResponse) surveyOptions.getEntity();
        options.getResult().setBackButton(true);
        options.getResult().setSaveAndContinue(true);
        options.getResult().setEosRedirectURL(qualtricsConfig.getRedirectUrl());
        options.getResult().setSurveyTermination("Redirect");
        log.info("New survey options {}", options.getResult());
        iqsfClient.updateSurveyOptions(surveyId, options.getResult());
        */
        iqsfClient.publishSurvey(surveyId);
        iqsfClient.activateSurvey(surveyId);
        return surveyId;
    }

    public void createQuestions(List<String> filterIds,
                                List<Question> questions,
                                String surveyId,
                                PossibleAnswer dependsOn,
                                QuestionAnswerWrapper parent) {
        questions.stream()
                .filter(question -> filterIds.contains(String.valueOf(question.getIdNode())) ||
                        ignoreEmailNode(question))
                .filter(question -> question.getDeleted() == 0)
                .forEach(question -> {
                    if (question.getLink() > 0) {
                        Node node = nodeDao.getNode(question.getLink());
                        createQuestions(moduleService.getFilterStudyAgent(question.getLink()), node.getChildNodes(), surveyId, dependsOn, parent);
                    } else {
                        QuestionAnswerWrapper questionAnswerWrapper = new QuestionAnswerWrapper(question, dependsOn);
                        questionAnswerWrapper.setParent(parent);

                        SimpleQuestionPayload questionPayload = buildQuestionPayload(questionAnswerWrapper);
                        Response responseQuestion = iqsfClient.createQuestion(surveyId, questionPayload, null);

                        if (!question.getChildNodes().isEmpty()) {
                            Long freetextIdNode = getFreeTextIdNode(question);
                            SurveyCreateResponse surveyCreateResponse = requireQuestionCreated(responseQuestion, question);
                            String qualtricsQID = surveyCreateResponse.getResult().getQuestionId();
                            questionAnswerWrapper.setQualtricsQID(qualtricsQID);
                            qsfQuestionMapperDao.save(new QSFQuestionMapper(new QSFQuestionMapperId(surveyId, qualtricsQID), question.getIdNode(), question.getType(), question.getName(), freetextIdNode));
                            question.getChildNodes()
                                    .stream()
                                    .filter(possibleAnswer -> possibleAnswer.getDeleted() == 0)
                                    .forEach(possibleAnswer -> {
                                        if (isChoicesRequired(possibleAnswer)) {
                                            questionAnswerWrapper.getChoiceSelectors().put(possibleAnswer, "q://" + qualtricsQID + "/SelectableChoice/" + possibleAnswer.getIdNode());
                                            if (Objects.nonNull(possibleAnswer.getChildNodes())) {
                                                createQuestions(filterIds, possibleAnswer.getChildNodes(), surveyId, possibleAnswer, questionAnswerWrapper);
                                            }
                                        }
                                    });
                        }
                    }
                });
    }

    /**
     * Deletes surveys in the connected Qualtrics account named exactly like the module, so a re-export
     * doesn't leave duplicates (the response import finds the module by survey name). Refuses, before
     * deleting anything, if any of them has recorded responses or its count can't be read.
     */
    private void deleteExistingSurveys(String surveyName) {
        List<String> existing = iqsfClient.findSurveyIdsByName(surveyName);
        log.info("Replace requested for '{}': {} existing survey(s) {}", surveyName, existing.size(), existing);
        for (String surveyId : existing) {
            int responses = iqsfClient.getRecordedResponseCount(surveyId);
            if (responses != 0) {
                String message = "Not replacing '" + surveyName + "': existing survey " + surveyId
                        + (responses < 0 ? " - could not check its responses." : " has " + responses + " recorded response(s).")
                        + " Nothing was deleted or exported.";
                log.error(message);
                throw new SurveyHasResponsesException(message);
            }
        }
        for (String surveyId : existing) {
            Response deleted = iqsfClient.deleteSurvey(surveyId);
            if (deleted.getStatus() != 200) {
                String message = "Could not delete existing survey " + surveyId + " for '" + surveyName + "': " + deleted.getEntity();
                log.error(message);
                throw new GenericException(message);
            }
            nodeQSFDao.deleteSurveyRecords(surveyId);
            log.info("Deleted existing Qualtrics survey {} ('{}') and its OccIDEAS mappings", surveyId, surveyName);
        }
    }

    private SurveyCreateResponse requireQuestionCreated(Response response, Question question) {
        Object entity = response.getEntity();
        if (entity instanceof SurveyCreateResponse) {
            return (SurveyCreateResponse) entity;
        }
        String message = "Qualtrics rejected question " + question.getIdNode() + " (" + question.getNumber() + " " + question.getName() + "): " + entity;
        log.error(message);
        throw new GenericException(message);
    }

    private Long getFreeTextIdNode(Question question) {
        Long freetextIdNode = null;
        if (QSFNodeTypeMapper.Q_FREQUENCY.getDescription().equalsIgnoreCase(question.getType())) {
            freetextIdNode = question.getChildNodes().get(0).getIdNode();
        }
        if (QSFNodeTypeMapper.Q_SINGLE.getDescription().equalsIgnoreCase(question.getType()) ||
                QSFNodeTypeMapper.Q_SIMPLE.getDescription().equalsIgnoreCase(question.getType())) {
            PossibleAnswer answer = question.getChildNodes().get(0);
            if (QSFNodeTypeMapper.P_FREETEXT.getDescription().equalsIgnoreCase(answer.getType())) {
                freetextIdNode = question.getChildNodes().get(0).getIdNode();
            }
        }
        return freetextIdNode;
    }

    private boolean ignoreEmailNode(Question question) {
        if (Objects.isNull(qualtricsConfig.getNode())) {
            return false;
        }
        return String.valueOf(question.getIdNode()).equalsIgnoreCase(qualtricsConfig.getNode().getEmail());
    }

    public void createQuestions(List<Question> questions, String surveyId, PossibleAnswer dependsOn, QuestionAnswerWrapper parent) {
        questions.stream().filter(question -> question.getDeleted() == 0)
                .forEach(question -> {
                    if (question.getLink() > 0) {
                        Node node = nodeDao.getNode(question.getLink());
                        createQuestions(node.getChildNodes(), surveyId, dependsOn, parent);
                    } else {
                        QuestionAnswerWrapper questionAnswerWrapper = new QuestionAnswerWrapper(question, dependsOn);
                        questionAnswerWrapper.setParent(parent);

                        SimpleQuestionPayload questionPayload = buildQuestionPayload(questionAnswerWrapper);
                        Response responseQuestion = iqsfClient.createQuestion(surveyId, questionPayload, null);
                        SurveyCreateResponse surveyCreateResponse = requireQuestionCreated(responseQuestion, question);
                        String qualtricsQID = surveyCreateResponse.getResult().getQuestionId();
                        questionAnswerWrapper.setQualtricsQID(qualtricsQID);
                        if (!question.getChildNodes().isEmpty()) {
                            Long freetextIdNode = getFreeTextIdNode(question);
                            qsfQuestionMapperDao.save(new QSFQuestionMapper(new QSFQuestionMapperId(surveyId, qualtricsQID), question.getIdNode(), question.getType(), question.getName(), freetextIdNode));
                            question.getChildNodes()
                                    .stream()
                                    .filter(possibleAnswer -> possibleAnswer.getDeleted() == 0)
                                    .forEach(possibleAnswer -> {
                                        if (isChoicesRequired(possibleAnswer)) {
                                            questionAnswerWrapper.getChoiceSelectors().put(possibleAnswer, "q://" + qualtricsQID + "/SelectableChoice/" + possibleAnswer.getIdNode());
                                            if (Objects.nonNull(possibleAnswer.getChildNodes())) {
                                                createQuestions(possibleAnswer.getChildNodes(), surveyId, possibleAnswer, questionAnswerWrapper);
                                            }
                                        }
                                    });
                        }
                    }
                });
    }

    private boolean isChoicesRequired(PossibleAnswer possibleAnswer) {
        return !QSFNodeTypeMapper.P_FREETEXT.getDescription().equalsIgnoreCase(possibleAnswer.getType());
    }

    public SimpleQuestionPayload buildQuestionPayload(QuestionAnswerWrapper questionAnswerWrapper) {
        Question question = questionAnswerWrapper.getQuestion();
        if (Objects.isNull(question.getChildNodes()) || question.getChildNodes().isEmpty()) {
            throw new GenericException("Question with child nodes are not allowed " + question.getIdNode());
        }
        SimpleQuestionPayload simpleQuestionPayload = new SimpleQuestionPayload();
        // No QuestionID: Qualtrics now rejects IDs not shaped "QID..." and assigns its own anyway
        // (we store the QID it returns in QUALTRICS_QUESTION_MAPPER).
        simpleQuestionPayload.setQuestionText(question.getName());
        QSFQuestionType questionTypeBaseOnAnswers = getQuestionTypeBaseOnAnswers(question);
        simpleQuestionPayload.setQuestionType(questionTypeBaseOnAnswers.getType());
        simpleQuestionPayload.setSelector(questionTypeBaseOnAnswers.getSelector());
        simpleQuestionPayload.setSubSelector(questionTypeBaseOnAnswers.getSubSelector());
        simpleQuestionPayload.setConfiguration(getDefaultConfiguration());
        simpleQuestionPayload.setQuestionDescription(question.getName());
        simpleQuestionPayload.setDataExportTag(question.getIdNode() + "-" + question.getNumber());
        QSFQuestionChoices derivedChoices = QSFNodeTypeMapper.getBaseOnType(question.getType(), question.getChildNodes().get(0).getType()).getBuildChoices().apply(question);
        simpleQuestionPayload.setChoices(derivedChoices.getChoices());
        simpleQuestionPayload.setChoiceOrderList(derivedChoices.getChoiceOrder().toArray(new String[0]));
        simpleQuestionPayload.setLanguageList(new ArrayList<>());
        simpleQuestionPayload.setValidation(new Validation(new Setting("ON", "ON", "None")));
        if (Objects.nonNull(questionAnswerWrapper.getDependsOn())) {
            List<Logic> logics = QSFNodeTypeMapper.getBaseOnType(question.getType(), questionAnswerWrapper.getQuestion().getType()).getBuildLogic().apply(questionAnswerWrapper);
            simpleQuestionPayload.setLogic(new DisplayLogic("BooleanExpression", false,
                    new Condition(buildLogicMap(logics), "If")));
        }
        return simpleQuestionPayload;
    }

    protected QSFQuestionType getQuestionTypeBaseOnAnswers(Question question) {
        if (!question.getChildNodes().isEmpty()) {
            String type = question.getChildNodes().get(0).getType();
            if (StringUtils.isEmpty(type)) {
                return QSFQuestionType.SINGLE_CHOICE;
            }
            if (!QSFNodeTypeMapper.P_SIMPLE_TYPE.getDescription().equalsIgnoreCase(type)) {
                return QSFNodeTypeMapper.getBaseOnType(question.getType(), type).getQualtricsType();
            }
        }
        return QSFNodeTypeMapper.getBaseOnType(question.getType(), question.getType()).getQualtricsType();
    }

    private Map<Integer, Logic> buildLogicMap(List<Logic> list) {
        Map<Integer, Logic> map = new HashMap<>();
        AtomicInteger count = new AtomicInteger(0);
        list.forEach(logic -> map.put(count.getAndIncrement(), logic));
        return map;
    }

    public Configuration getDefaultConfiguration() {
        return configuration;
    }

    private SurveyCreateResult createSurvey(JobModule moduleVO, String surveyName) {
        Response response = iqsfClient.createSurvey(new SurveyCreateRequest(
                StringUtils.isNotBlank(surveyName) ? surveyName : moduleVO.getName().replaceAll("\\s+", ""),
                "EN",
                "CORE"
        ));
        Object entity = response.getEntity();
        if (entity instanceof SurveyCreateResponse) {
            SurveyCreateResponse surveyCreateResponse = (SurveyCreateResponse) entity;
            nodeQSFDao.save(surveyCreateResponse.getResult().getSurveyId(), moduleVO.getIdNode(), null);
            return surveyCreateResponse.getResult();
        }
        return null;
    }

    private GetBlockElementResult getBlock(String surveyId, String blockId) {
        Response response = iqsfClient.getBlock(surveyId, blockId);
        Object entity = response.getEntity();
        if (entity instanceof GetBlockElementResponse) {
            GetBlockElementResponse getBlockElementResponse = (GetBlockElementResponse) entity;
            return getBlockElementResponse.getResult();
        }
        return null;
    }

    private void createPageBreaks(GetBlockElementResult getBlockElementResult) {
        int size = getBlockElementResult.getBlockElement().size();
        int x = 0;
        for (int i = 0; i < size; i++) {
            getBlockElementResult.getBlockElement().add(x + 1, new BlockElement("Page Break", null));
            x += 2;
        }
    }
}
