/**
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

package org.opencloudengine.flamingo2.util;

import org.opencloudengine.flamingo2.core.exception.ServiceException;
import org.opencloudengine.flamingo2.model.workflow.*;
import org.opencloudengine.flamingo2.util.el.ELEvaluator;
import org.slf4j.helpers.MessageFormatter;

import java.text.SimpleDateFormat;
import java.util.*;
import java.util.Properties;

/**
 * Workflow XML에 포함되어 있는 값들을 손쉽게 처리할 수 있도록 해주는 유틸리티.
 *
 * @author Byoung Gon, Kim
 * @since 0.2
 */
public class WorkflowUtils {
    /**
     * Variables에 포함되어 있는 변수의 Key Value를 Map으로 변환한다.
     *
     * @param variables {@link org.opencloudengine.flamingo2.model.workflow.Variables}
     * @return Key Value Map
     */
    public static Map<String, String> variablesToMap(Variables variables) {
        List<Variable> vars = variables.getVariable();
        return variablesToMap(vars);
    }

    /**
     * Variables에 포함되어 있는 변수의 Key Value를 Properties으로 변환한다.
     *
     * @param variables {@link org.opencloudengine.flamingo2.model.workflow.Variables}
     * @return Key Value Properties
     */
    public static Properties variablesToProperties(Variables variables) {
        Properties properties = new Properties();
        List<Variable> vars = variables.getVariable();
        for (Variable var : vars) {
            properties.setProperty(var.getName(), var.getValue());
        }
        return properties;
    }

    /**
     * Variable의 리스트를 Key Value 형식의 Map으로 변환한다.
     *
     * @param vars {@link org.opencloudengine.flamingo2.model.workflow.Variables}의 리스트
     * @return Key Value Map
     */
    public static Map<String, String> variablesToMap(List<Variable> vars) {
        Map<String, String> params = new HashMap<String, String>();
        for (Variable var : vars) {
            params.put(var.getName(), var.getValue());
        }
        return params;
    }

    /**
     * Variable의 리스트를 Key Value 형식의 Map으로 변환한다.
     *
     * @param vars      {@link org.opencloudengine.flamingo2.model.workflow.Variables}의 리스트
     * @param evaluator EL Evaluator
     * @return Key Value Map
     */
    public static Map<String, String> variablesToMap(List<Variable> vars, ELEvaluator evaluator) {
        Map<String, String> params = new HashMap<String, String>();
        for (Variable var : vars) {
            try {
                params.put(var.getName(), evaluator.evaluate(var.getValue(), String.class));
            } catch (Exception ex) {
                String message = MessageFormatter.format("EL Evaluator가 '{0}={1}'값을 처리할 수 없습니다.", var.getName(), var.getValue()).getMessage();
                throw new ServiceException(message, ex);
            }
        }
        return params;
    }

    /**
     * Workflow에 정의되어 있는 Global Variable을 추출하여 Map으로 구성한다.
     *
     * @param workflow Workflow JAXB Object
     * @return Global Variable의 Map
     */
    public static Map<String, String> getGlobalVariables(Workflow workflow) {
        Map<String, String> globalVariables = new HashMap<String, String>();
        List<GlobalVariable> globalVariable = workflow.getGlobalVariables().getGlobalVariable();
        for (GlobalVariable variable : globalVariable) {
            globalVariables.put(variable.getName(), variable.getValue());
        }
        return globalVariables;
    }

    /**
     * 임시 출력 경로를 생성한다.
     *
     * @param actionName 액션명
     * @return 임시 출력 경로
     */
    public static String getOutputTemporaryPath(String actionName) {
        SimpleDateFormat formatter = new SimpleDateFormat("yyyyMMdd-HHmmss-SSS");
        return "/temp/" + actionName + "_" + formatter.format(new Date());
    }
}