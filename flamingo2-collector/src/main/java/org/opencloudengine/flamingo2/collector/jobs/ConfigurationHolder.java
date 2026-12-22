/*
 * Copyright (C) 2011 Flamingo Project (https://github.com/OpenCloudEngine/flamingo2).
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */
package org.opencloudengine.flamingo2.collector.jobs;

import org.opencloudengine.flamingo2.collector.ApplicationContextRegistry;
import org.springframework.context.ApplicationContext;

import java.util.HashMap;
import java.util.Map;
import java.util.Properties;

public class ConfigurationHolder {

    private static Map<String, SystemConfig> configs;

    static {
        ApplicationContext applicationContext = ApplicationContextRegistry.getApplicationContext();
        Properties props = (Properties) applicationContext.getBean("storageClusters");

        configs = new HashMap();

        String[] names = props.getProperty("cluster.names").split(",");
        String[] qualifiers = props.getProperty("cluster.qualifiers").split(",");

        for (int i = 0; i < qualifiers.length; i++) {
            String qualifier = qualifiers[i];
            String name = names[i];

            SystemConfig engine = new SystemConfig();
            configs.put(qualifier, engine);

            engine.setId(qualifier);
            engine.setWebIp(props.getProperty(qualifier + ".web.address"));
            engine.setWebPort(Integer.parseInt(props.getProperty(qualifier + ".web.port")));
            engine.setName(name);

            engine.setObjectStorageEnabled(parseBoolean(props, qualifier + ".object.storage.enabled", false));
            engine.setObjectStorageProvider(parseString(props, qualifier + ".object.storage.provider", "minio"));
            engine.setObjectStorageEndpoint(parseString(props, qualifier + ".object.storage.endpoint", ""));
            engine.setObjectStorageBucket(parseString(props, qualifier + ".object.storage.bucket", ""));
            engine.setObjectStorageTimeout(parseInt(props, qualifier + ".object.storage.timeout", 30000));

            engine.setObjectAgentAddress(parseString(props, qualifier + ".object.agent.address", "127.0.0.1"));
            engine.setObjectAgentPort(parseInt(props, qualifier + ".object.agent.port", 2020));
        }

    }

    public static SystemConfig getConfig(String configName) {
        return configs.get(configName);
    }

    public static Map<String, SystemConfig> getConfigs() {
        return configs;
    }

    private static String parseString(Properties props, String key, String defaultValue) {
        String value = props.getProperty(key);
        return value == null || value.trim().isEmpty() ? defaultValue : value;
    }

    private static int parseInt(Properties props, String key, int defaultValue) {
        String value = props.getProperty(key);
        if (value == null || value.trim().isEmpty()) return defaultValue;
        try {
            return Integer.parseInt(value);
        } catch (Exception ex) {
            return defaultValue;
        }
    }

    private static boolean parseBoolean(Properties props, String key, boolean defaultValue) {
        String value = props.getProperty(key);
        if (value == null || value.trim().isEmpty()) return defaultValue;
        return Boolean.parseBoolean(value);
    }

}
