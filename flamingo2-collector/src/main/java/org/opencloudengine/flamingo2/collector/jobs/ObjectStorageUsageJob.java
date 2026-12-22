package org.opencloudengine.flamingo2.collector.jobs;

import org.opencloudengine.flamingo2.collector.ApplicationContextRegistry;
import org.opencloudengine.flamingo2.collector.repository.ObjectStorageService;
import org.quartz.JobExecutionContext;
import org.quartz.JobExecutionException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationContext;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;

public class ObjectStorageUsageJob extends RemoteInvocation {

    private Logger logger = LoggerFactory.getLogger(ObjectStorageUsageJob.class);

    @Override
    protected void executeInternal(JobExecutionContext context) throws JobExecutionException {
        logger.info("Object Storage 사용량/연결 정보 수집을 시작합니다.");

        ApplicationContext applicationContext = ApplicationContextRegistry.getApplicationContext();
        Map<String, SystemConfig> configs = ConfigurationHolder.getConfigs();
        ObjectStorageService storageService = applicationContext.getBean(ObjectStorageService.class);

        Collection<SystemConfig> values = configs.values();
        for (SystemConfig config : values) {
            if (!config.isObjectStorageEnabled()) {
                continue;
            }

            String address = config.getObjectAgentAddress();
            int port = config.getObjectAgentPort();

            try {
                ObjectStorageAgentService service = getObjectStorageAgentService(address, port);
                Map<String, Object> options = new HashMap<>();
                options.put("provider", config.getObjectStorageProvider());
                options.put("endpoint", config.getObjectStorageEndpoint());
                options.put("bucket", config.getObjectStorageBucket());
                options.put("timeout", config.getObjectStorageTimeout());

                Map<String, Object> storageInfo = service.getObjectStorageInfo(options);
                if (storageInfo == null || Boolean.FALSE.equals(storageInfo.get("cephMetricsAvailable"))) {
                    logger.warn("Object Storage에서 유효한 사용량을 받지 못했습니다. cluster={}", config.getId());
                    continue;
                }
                Map<String, Object> metrics = new HashMap<>(storageInfo);
                metrics.put("type", config.getObjectStorageProvider());
                storageService.collect(config.getId(), config.getName(), metrics);
            } catch (Exception ex) {
                logger.warn("Object Storage 정보를 수집할 수 없습니다. cluster={}", config.getId(), ex);
            }
        }
    }

    private ObjectStorageAgentService getObjectStorageAgentService(String agentAddress, int agentPort) {
        String remoteServiceUrl = this.getRemoteServiceUrl(agentAddress, agentPort, "objectstorage");
        return this.getRemoteService(remoteServiceUrl, ObjectStorageAgentService.class);
    }
}
