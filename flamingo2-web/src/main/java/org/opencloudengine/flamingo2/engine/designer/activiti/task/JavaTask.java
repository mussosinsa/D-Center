/**
 * Copyright (C) 2011 Flamingo Project (http://www.cloudine.io).
 * <p/>
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 * <p/>
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 * <p/>
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */
package org.opencloudengine.flamingo2.engine.designer.activiti.task;

import com.google.common.base.Joiner;
import org.apache.commons.io.FileUtils;
import org.apache.commons.lang.StringUtils;
import org.opencloudengine.flamingo2.engine.remote.EngineService;
import org.opencloudengine.flamingo2.util.cli.FileWriter;
import org.opencloudengine.flamingo2.util.cli.ManagedProcess;
import org.opencloudengine.flamingo2.web.configuration.EngineConfig;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.helpers.MessageFormatter;
import org.springframework.util.FileCopyUtils;
import org.uengine.kernel.ProcessInstance;

import java.io.File;
import java.io.IOException;
import java.util.*;

import static org.apache.commons.lang.StringUtils.isEmpty;
import static org.opencloudengine.flamingo2.util.StringUtils.listToDelimitedString;
import static org.opencloudengine.flamingo2.web.configuration.ConfigurationHelper.getHelper;

/**
 * Java를 실행하는 태스크
 *
 * @author Jae Hee, Lee
 * @since 2.0
 */
public class JavaTask extends InterceptorAbstractTask {

    /**
     * SLF4J Logging
     */
    private Logger logger = LoggerFactory.getLogger(JavaTask.class);

    @Override
    public void runTask(ProcessInstance instance) throws Exception {

        FileUtils.forceMkdir(new File(working));


        saveScriptFile(buildCommand(working), working);

        String cli = MessageFormatter.arrayFormat("sh {}/script.sh", new Object[]{working}).getMessage();
        saveCommandFile(cli, working);
        String[] cmds = StringUtils.splitPreserveAllTokens(cli, " ");

        FileWriter fileWriter = new FileWriter(logger, working + "/task.log");

        Map<String, Object> socketParams = new HashMap<>();
        socketParams.put("identifier", getIdentifier());
        socketParams.put("taskId", getTaskId());
        socketParams.put("type", "workflow");
        socketParams.put("user", getUser());

        ManagedProcess managedProcess = new ManagedProcess(cmds, getDefaultEnvs(working), working, logger, fileWriter);
        managedProcess.setSocketParams(socketParams);
        managedProcess.run();
    }

    /**
     * command line 명령어를 생성한다.
     */
    private String buildCommand(String working) {
        List<String> command = new LinkedList<>();

        Map<String, String> defaultEnvs = getDefaultEnvs(working);
        Set<String> keys = defaultEnvs.keySet();
        for (String key : keys) {
            if (!isEmpty(defaultEnvs.get(key))) {
                command.add(MessageFormatter.arrayFormat("export {}={}\n", new Object[]{key, defaultEnvs.get(key)}).getMessage());
            }
        }

        command.add(getHelper().get("java.home") + "/bin/java");

        if (variable.get("javaOpts") != null && !StringUtils.isEmpty(variable.get("javaOpts").toString())) {
            command.add(resolve(variable.get("javaOpts").toString().trim()));
        }

        command.add("-classpath");
        downloadClasses(command, working);

        if (variable.get("driver") != null && !StringUtils.isEmpty(variable.get("driver").toString())) {
            command.add(resolve(variable.get("driver").toString().trim()));
        }

        if (variable.get("variableValues") != null && !StringUtils.isEmpty(variable.get("variableValues").toString())) {
            String[] args = variable.get("variableValues").toString().trim().split(",");
            for (String arg : args) {
                command.add(resolve(arg));
            }
        }

        return listToDelimitedString(command, " ");
    }

    /**
     * Java JAR 파일을 다운로드한다.
     *
     * @param command 커맨드 라인
     */
    private void downloadClasses(List<String> command, String working) {
        List<String> dependencies = new ArrayList<>();

        dependencies.add(localArtifact(variable.get("jar").toString().trim(), working));

        if (variable.get("path") != null && !StringUtils.isEmpty(variable.get("path").toString())) {
            String[] classpaths = variable.get("path").toString().trim().split(",");
            for (String classpath : classpaths) {
                dependencies.add(localArtifact(resolve(classpath), working));
            }
        }
        dependencies.add(working);
        command.add(Joiner.on(":").join(dependencies));
    }

    private String localArtifact(String location, String working) {
        java.nio.file.Path file = java.nio.file.Path.of(location);
        if (!file.isAbsolute()) {
            file = java.nio.file.Path.of(working).resolve(file);
        }
        if (!java.nio.file.Files.isRegularFile(file)) {
            throw new IllegalArgumentException("Java artifact is unavailable as a local file: " + location);
        }
        return file.toAbsolutePath().normalize().toString();
    }

    /**
     * 스크립트를 <tt>script.sh</tt> 파일로 저장한다.
     *
     * @param script  스크립트
     * @param baseDir 파일을 저장할 기준경로
     * @return 저장한 파일의 절대 경로
     * @throws java.io.IOException 파일을 저장할 수 없는 경우
     */
    private String saveScriptFile(String script, String baseDir) throws IOException {
        File cliPath = new File(baseDir, "script.sh");
        FileCopyUtils.copy(script.getBytes(), cliPath);
        return cliPath.getAbsolutePath();
    }

    /**
     * 커멘트를 <tt>command.sh</tt> 파일로 저장한다.
     *
     * @param command 커멘드
     * @param baseDir 파일을 저장할 기준경로
     * @return 저장한 파일의 절대 경로
     * @throws java.io.IOException 파일을 저장할 수 없는 경우
     */
    private String saveCommandFile(String command, String baseDir) throws IOException {
        File cliPath = new File(baseDir, "command.sh");
        FileCopyUtils.copy(command.getBytes(), cliPath);
        return cliPath.getAbsolutePath();
    }

    /**
     * 스크립트를 실행하기 위해서 필요한 환경변수를 가져온다.
     *
     * @return 환경변수
     */
    public Map<String, String> getDefaultEnvs(String working) {
        Map<String, String> envs = new HashMap<>();

        envs.put("PATH", "/bin:/usr/bin:/usr/local/bin");
        envs.put("JAVA_HOME", getHelper().get("java.home"));

        String[] environmentKeys = getValues("environmentKeys");
        String[] environmentValues = getValues("environmentValues");

        if (environmentKeys != null) {
            for (int i = 0; i < environmentKeys.length; i++) {
                envs.put(environmentKeys[i], environmentValues[i]);
            }
        }

        return envs;
    }
}