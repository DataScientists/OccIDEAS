package org.occideas.qsf.service;

import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.occideas.config.QualtricsConfig;
import org.occideas.module.service.ModuleService;
import org.occideas.vo.ModuleVO;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

/**
 * "Export All Surveys to Qualtrics" (Admin page): exports every job module (type M_Module) in full,
 * one at a time, replacing any same-named survey that has no recorded responses. Not transactional itself:
 * each module runs in its own transaction (QSFConversionService.exportModule) so one failure doesn't stop the rest.
 */
@Service
public class QualtricsBulkExportService {

    private final Logger log = LogManager.getLogger(this.getClass());

    @Autowired
    private ModuleService moduleService;
    @Autowired
    private QSFConversionService qsfConversionService;
    @Autowired
    private QualtricsConfig qualtricsConfig;

    /** Job modules the bulk export would include, sorted by name. */
    public List<ModuleVO> exportableModules() {
        return moduleService.listAll().stream()
                .filter(module -> "M_Module".equals(module.getType()))
                .filter(module -> !Integer.valueOf(1).equals(module.getDeleted()))
                .sorted(Comparator.comparing(ModuleVO::getName, String.CASE_INSENSITIVE_ORDER))
                .collect(Collectors.toList());
    }

    public String qualtricsUrl() {
        return qualtricsConfig.getUrl();
    }

    @Async("threadPoolTaskExecutor")
    public void exportAllToQualtrics(boolean replaceExisting) {
        List<ModuleVO> modules = exportableModules();
        log.info("Export all to Qualtrics ({}): {} job modules, replaceExisting={}",
                qualtricsConfig.getUrl(), modules.size(), replaceExisting);
        List<String> exported = new ArrayList<>();
        List<String> skipped = new ArrayList<>();
        List<String> failed = new ArrayList<>();
        int position = 0;
        for (ModuleVO module : modules) {
            position++;
            String label = module.getName() + " (" + module.getIdNode() + ")";
            log.info("Export all to Qualtrics: [{}/{}] {}", position, modules.size(), label);
            try {
                String surveyId = qsfConversionService.exportModule(module.getIdNode(), replaceExisting);
                exported.add(module.getName() + " " + surveyId);
            } catch (QSFConversionService.SurveyHasResponsesException e) {
                skipped.add(label + ": " + e.getMessage());
            } catch (Throwable e) {
                log.error("Export all to Qualtrics: " + label + " failed", e);
                failed.add(label + ": " + e.getMessage());
            }
        }
        log.info("Export all to Qualtrics finished. Exported {}: {} | Skipped {}: {} | Failed {}: {}",
                exported.size(), exported, skipped.size(), skipped, failed.size(), failed);
    }
}
