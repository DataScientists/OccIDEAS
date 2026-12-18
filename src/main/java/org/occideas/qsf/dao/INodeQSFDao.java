package org.occideas.qsf.dao;

import org.occideas.entity.NodeQSF;

import java.util.List;

public interface INodeQSFDao {

    String save(String surveyId, long idNode, String results);

    /** Removes the node_qsf row and QUALTRICS_QUESTION_MAPPER rows for a survey. */
    void deleteSurveyRecords(String surveyId);

    String getSurveyIdByIdNode(long idNode);

    NodeQSF getByIdNode(long idNode);

    List<NodeQSF> list();

    void cleanSurveyResponses();
}
