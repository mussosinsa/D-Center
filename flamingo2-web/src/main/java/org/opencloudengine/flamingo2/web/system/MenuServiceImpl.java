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
package org.opencloudengine.flamingo2.web.system;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class MenuServiceImpl implements MenuService {

    @Autowired
    MenuRepository repository;

    @Override
    public List<Map<String, Object>> select(Map<String, Object> params) {
        List<Map<String, Object>> treeList = new ArrayList<>(repository.select(params));
        treeList.removeIf(item -> isRemovedMenu(String.valueOf(item.get("menu_ns"))));
        List<Map<String, Object>> returnList = new ArrayList();

        String lvl;
        for (Map<String, Object> treeItem : treeList) {
            Boolean leaf = Boolean.valueOf(treeItem.get("leaf").toString());
            treeItem.put("leaf", leaf);
            lvl = treeItem.get("lvl").toString();

            if (lvl.equals("0")) {
                if (leaf) {
                    returnList.add(treeItem);
                } else {
                    String id = treeItem.get("menu_id").toString();
                    List<Map<String, Object>> childList = new ArrayList();
                    for (Map<String, Object> childItem : treeList) {
                        String parentId = childItem.get("prnts_menu_id").toString();
                        if (parentId.equals(id)) {
                            childList.add(childItem);
                        }
                    }

                    if (!childList.isEmpty()) {
                        treeItem.put("children", childList);
                        returnList.add(treeItem);
                    }
                }
            }
        }
        boolean hasDashboard = returnList.stream()
                .anyMatch(item -> "dashboard.DataCenterDashboard".equals(item.get("menu_ns")));
        if (!hasDashboard) {
            Map<String, Object> dashboard = new java.util.LinkedHashMap<>();
            dashboard.put("menu_id", "integrated-dashboard");
            dashboard.put("menu_ns", "dashboard.DataCenterDashboard");
            dashboard.put("menu_nm", "Dashboard");
            dashboard.put("icon_css_nm", "fa-tachometer");
            dashboard.put("leaf", true);
            returnList.add(0, dashboard);
        }
        boolean hasAnalysis = returnList.stream()
                .anyMatch(item -> "dashboard.AnalysisDashboard".equals(item.get("menu_ns")));
        if (!hasAnalysis) {
            Map<String, Object> analysis = new java.util.LinkedHashMap<>();
            analysis.put("menu_id", "integrated-analysis");
            analysis.put("menu_ns", "dashboard.AnalysisDashboard");
            analysis.put("menu_nm", "ko_KR".equals(params.get("locale")) ? "분석" : "Analysis");
            analysis.put("icon_css_nm", "fa-bar-chart");
            analysis.put("leaf", true);
            returnList.add(analysis);
        }
        return returnList;
    }

    private boolean isRemovedMenu(String namespace) {
        return namespace.startsWith("monitoring.")
                || namespace.startsWith("archive.yarn.")
                || namespace.startsWith("archive.mapreduce.")
                || namespace.startsWith("fs.hdfs.")
                || namespace.startsWith("fs.audit.")
                || namespace.startsWith("hive.")
                || namespace.startsWith("pig.")
                || namespace.equals("system.authority.HdfsBrowserAuthority");
    }

    @Override
    public List<Map<String, Object>> selectNode(Map<String, Object> params) {
        return repository.selectNode(params);
    }

    @Override
    public void insert(Map<String, Object> params) {
        repository.insert(params);
    }

    @Override
    public void update(Map<String, Object> params) {
        repository.update(params);
    }

    @Override
    public void delete(Map<String, Object> params) {
        repository.delete(params);
    }
}
