/*
 * Copyright (C) 2011 Flamingo Project (http://www.cloudine.io).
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
Ext.define('Flamingo2.view.designer.nodeList.NodeListModel', {
    extend: 'Ext.app.ViewModel',
    alias: 'viewmodel.nodeListModel',

    stores: {
        nodemeta: {
            model: 'Flamingo2.model.designer.NodeMeta',

            data: [ // TODO description 다국어 처리
                {
                    "type": "OTHERS",
                    "icon": CONSTANTS.CONTEXT_PATH + "/resources/images/icons/workflow/workflow-condition-if.png",
                    "identifier": "BPMN_INCLUSIVE_FORK",
                    "name": message.msg('workflow.common.inclusive.fork'),
                    "qualifierLabel": "inclusive_fork",
                    "description": message.msg('workflow.common.inclusive.fork'),
                    "isCheckColumns": false,
                    "fixedInputColumns": false,
                    "fixedOutputColumns": false,
                    "readOnlyOutputColumns": false,
                    "ignoreInput": true,
                    "ignoreOutput": true,
                    "minPrevNodeCounts": 1,
                    "maxPrevNodeCounts": -1,
                    "minNextNodeCounts": 1,
                    "maxNextNodeCounts": -1,
                    "notAllowedPrevTypes": "",
                    "notAllowedNextTypes": "",
                    "notAllowedPrevNodes": "END",
                    "notAllowedNextNodes": ""
                },
                {
                    "type": "OTHERS",
                    "icon": CONSTANTS.CONTEXT_PATH + "/resources/images/icons/workflow/workflow-condition-end.png",
                    "identifier": "BPMN_INCLUSIVE_JOIN",
                    "name": message.msg('workflow.common.inclusive.join'),
                    "qualifierLabel": "inclusive_join",
                    "description": message.msg('workflow.common.inclusive.join'),
                    "isCheckColumns": false,
                    "fixedInputColumns": false,
                    "fixedOutputColumns": false,
                    "readOnlyOutputColumns": false,
                    "ignoreInput": true,
                    "ignoreOutput": true,
                    "minPrevNodeCounts": 1,
                    "maxPrevNodeCounts": -1,
                    "minNextNodeCounts": 1,
                    "maxNextNodeCounts": -1,
                    "notAllowedPrevTypes": "",
                    "notAllowedNextTypes": "",
                    "notAllowedPrevNodes": "END",
                    "notAllowedNextNodes": ""
                },
                {
                    "type": "OTHERS",
                    "icon": CONSTANTS.CONTEXT_PATH + '/resources/images/icons/workflow/workflow-pararell-process.png',
                    "identifier": "BPMN_PARALLEL",
                    "name": message.msg('workflow.common.pararell.join'),
                    "qualifierLabel": "parallel",
                    "description": message.msg('workflow.common.pararell.join'),
                    "isCheckColumns": false,
                    "fixedInputColumns": false,
                    "fixedOutputColumns": false,
                    "readOnlyOutputColumns": false,
                    "ignoreInput": true,
                    "ignoreOutput": true,
                    "minPrevNodeCounts": 0,
                    "maxPrevNodeCounts": -1,
                    "minNextNodeCounts": 0,
                    "maxNextNodeCounts": -1,
                    "notAllowedPrevTypes": "",
                    "notAllowedNextTypes": "",
                    "notAllowedPrevNodes": "",
                    "notAllowedNextNodes": ""
                },
                {
                    "type": "OTHERS",
                    "icon": CONSTANTS.CONTEXT_PATH + "/resources/images/icons/workflow/workflow-pararell-end.png",
                    "identifier": "BPMN_JOIN",
                    "name": message.msg('workflow.common.pararell.fork'),
                    "qualifierLabel": "join",
                    "description": message.msg('workflow.common.pararell.fork'),
                    "isCheckColumns": false,
                    "fixedInputColumns": false,
                    "fixedOutputColumns": false,
                    "readOnlyOutputColumns": false,
                    "ignoreInput": true,
                    "ignoreOutput": true,
                    "minPrevNodeCounts": 1,
                    "maxPrevNodeCounts": -1,
                    "minNextNodeCounts": 1,
                    "maxNextNodeCounts": -1,
                    "notAllowedPrevTypes": "",
                    "notAllowedNextTypes": "",
                    "notAllowedPrevNodes": "END",
                    "notAllowedNextNodes": ""
                },
                /*
                 {
                 "type": "OTHERS",
                 "icon": CONSTANTS.CONTEXT_PATH + '/resources/images/icons/workflow/workflow-sub.png',
                 "identifier": "SUBPROCESS",
                 "name": message.msg('workflow.common.subflow'),
                 "qualifierLabel": "subprocess",
                 "description": message.msg('workflow.common.subflow'),
                 "isCheckColumns": false,
                 "fixedInputColumns": false,
                 "fixedOutputColumns": false,
                 "readOnlyOutputColumns": false,
                 "ignoreInput": true,
                 "ignoreOutput": true,
                 "minPrevNodeCounts": 0,
                 "maxPrevNodeCounts": -1,
                 "minNextNodeCounts": 0,
                 "maxNextNodeCounts": -1,
                 "notAllowedPrevTypes": "",
                 "notAllowedNextTypes": "",
                 "notAllowedPrevNodes": "",
                 "notAllowedNextNodes": ""
                 },
                 */




                {
                    "type": "OTHERS",
                    "icon": CONSTANTS.CONTEXT_PATH + "/resources/images/icons/workflow/workflow-java.png",
                    "identifier": "HADOOP_JAVA",
                    "name": message.msg('workflow.common.java'),
                    "qualifierLabel": "java",
                    "description": message.msg('workflow.common.java'),
                    "isCheckColumns": false,
                    "fixedInputColumns": false,
                    "fixedOutputColumns": false,
                    "readOnlyOutputColumns": false,
                    "ignoreInput": true,
                    "ignoreOutput": true,
                    "minPrevNodeCounts": 1,
                    "maxPrevNodeCounts": -1,
                    "minNextNodeCounts": 1,
                    "maxNextNodeCounts": -1,
                    "notAllowedPrevTypes": "",
                    "notAllowedNextTypes": "",
                    "notAllowedNextNodes": ""
                },


                {
                    "type": "OTHERS",
                    "icon": CONSTANTS.CONTEXT_PATH + "/resources/images/icons/workflow/workflow-shell.png",
                    "identifier": "HADOOP_SHELL",
                    "name": message.msg('workflow.common.shell'),
                    "qualifierLabel": "shell",
                    "description": message.msg('workflow.common.shell'),
                    "isCheckColumns": false,
                    "fixedInputColumns": false,
                    "fixedOutputColumns": false,
                    "readOnlyOutputColumns": false,
                    "ignoreInput": true,
                    "ignoreOutput": true,
                    "minPrevNodeCounts": 1,
                    "maxPrevNodeCounts": -1,
                    "minNextNodeCounts": 1,
                    "maxNextNodeCounts": -1,
                    "notAllowedPrevTypes": "",
                    "notAllowedNextTypes": "",
                    "notAllowedNextNodes": ""
                },
                {
                    "type": "OTHERS",
                    "icon": CONSTANTS.CONTEXT_PATH + "/resources/images/icons/workflow/workflow-r.png",
                    "identifier": "HADOOP_R",
                    "name": message.msg('workflow.common.r'),
                    "qualifierLabel": "R",
                    "description": message.msg('workflow.common.r'),
                    "isCheckColumns": false,
                    "fixedInputColumns": false,
                    "fixedOutputColumns": false,
                    "readOnlyOutputColumns": false,
                    "ignoreInput": true,
                    "ignoreOutput": true,
                    "minPrevNodeCounts": 1,
                    "maxPrevNodeCounts": -1,
                    "minNextNodeCounts": 1,
                    "maxNextNodeCounts": -1,
                    "notAllowedPrevTypes": "",
                    "notAllowedNextTypes": "",
                    "notAllowedNextNodes": ""
                },
                {
                    "type": "OTHERS",
                    "icon": CONSTANTS.CONTEXT_PATH + "/resources/images/icons/workflow/workflow-python.png",
                    "identifier": "HADOOP_PYTHON",
                    "name": message.msg('workflow.common.python'),
                    "qualifierLabel": "python",
                    "description": message.msg('workflow.common.python'),
                    "isCheckColumns": false,
                    "fixedInputColumns": false,
                    "fixedOutputColumns": false,
                    "readOnlyOutputColumns": false,
                    "ignoreInput": true,
                    "ignoreOutput": true,
                    "minPrevNodeCounts": 1,
                    "maxPrevNodeCounts": -1,
                    "minNextNodeCounts": 1,
                    "maxNextNodeCounts": -1,
                    "notAllowedPrevTypes": "",
                    "notAllowedNextTypes": "",
                    "notAllowedNextNodes": ""
                },





                /*
                 {
                 "type": "ETL",
                 "icon": CONSTANTS.CONTEXT_PATH + "/resources/images/icons/workflow/workflow-etl.png",
                 "jobType": "MAPREDUCE",
                 "identifier": "ETL_APACHE_ACCESS",
                 "name": "Apache Access To CSV",
                 "qualifierLabel": "apache_access",
                 "description": "Apache Access To CSV",
                 "isCheckColumns": false,
                 "fixedInputColumns": false,
                 "fixedOutputColumns": false,
                 "readOnlyOutputColumns": false,
                 "ignoreInput": true,
                 "ignoreOutput": true,
                 "minPrevNodeCounts": 0,
                 "maxPrevNodeCounts": -1,
                 "minNextNodeCounts": 0,
                 "maxNextNodeCounts": -1,
                 "notAllowedPrevTypes": "",
                 "notAllowedNextTypes": "",
                 "notAllowedPrevNodes": "",
                 "notAllowedNextNodes": ""
                 },
                 */
                /*
                 {
                 "type": "ETL",
                 "icon": CONSTANTS.CONTEXT_PATH + "/resources/images/icons/workflow/workflow-etl.png",
                 "jobType": "MAPREDUCE",
                 "identifier": "ETL_UIMA_SEQ",
                 "name": "UIMA To Sequence File",
                 "qualifierLabel": "uima_seq",
                 "description": "UIMA To Sequence File",
                 "isCheckColumns": false,
                 "fixedInputColumns": false,
                 "fixedOutputColumns": false,
                 "readOnlyOutputColumns": false,
                 "ignoreInput": true,
                 "ignoreOutput": true,
                 "minPrevNodeCounts": 0,
                 "maxPrevNodeCounts": -1,
                 "minNextNodeCounts": 0,
                 "maxNextNodeCounts": -1,
                 "notAllowedPrevTypes": "",
                 "notAllowedNextTypes": "",
                 "notAllowedPrevNodes": "",
                 "notAllowedNextNodes": ""
                 },
                 */
                /*
                 {
                 "type": "ETL",
                 "icon": CONSTANTS.CONTEXT_PATH + "/resources/images/icons/workflow/workflow-etl.png",
                 "jobType": "MAPREDUCE",
                 "identifier": "ETL_UIMA_APP",
                 "name": "UIMA Application",
                 "qualifierLabel": "uima_app",
                 "description": "UIMA Application",
                 "isCheckColumns": false,
                 "fixedInputColumns": false,
                 "fixedOutputColumns": false,
                 "readOnlyOutputColumns": false,
                 "ignoreInput": true,
                 "ignoreOutput": true,
                 "minPrevNodeCounts": 0,
                 "maxPrevNodeCounts": -1,
                 "minNextNodeCounts": 0,
                 "maxNextNodeCounts": -1,
                 "notAllowedPrevTypes": "",
                 "notAllowedNextTypes": "",
                 "notAllowedPrevNodes": "",
                 "notAllowedNextNodes": ""
                 },
                 */
























            ]
        }
    }
});