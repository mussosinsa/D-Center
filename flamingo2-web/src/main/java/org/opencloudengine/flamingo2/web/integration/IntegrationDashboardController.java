package org.opencloudengine.flamingo2.web.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import org.opencloudengine.flamingo2.integration.DashboardClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.ResponseBody;

import javax.servlet.ServletContext;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

@Controller
@RequestMapping("/operations/dashboard")
public class IntegrationDashboardController {
    private static final Logger LOG = LoggerFactory.getLogger(IntegrationDashboardController.class);
    private static final String[] SERVICES = {"ceph", "metadata", "analytics"};

    @Autowired
    private ServletContext servletContext;

    @Value("#{config['integration.dashboard.url']}")
    private String configuredDashboardUrl;

    @RequestMapping(value = {"/", "/main.css", "/main.js"}, method = RequestMethod.GET)
    public void asset(HttpServletRequest request, HttpServletResponse response) throws IOException {
        String path = request.getRequestURI();
        String name;
        if (path.endsWith("/main.css")) {
            name = "main.css";
            response.setContentType("text/css;charset=UTF-8");
        } else if (path.endsWith("/main.js")) {
            name = "main.js";
            response.setContentType("application/javascript;charset=UTF-8");
        } else {
            name = "index.html";
            response.setContentType("text/html;charset=UTF-8");
        }
        response.setHeader("Content-Security-Policy",
                "default-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'");
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Referrer-Policy", "no-referrer");
        response.setHeader("Cache-Control", "no-store");
        try (InputStream asset = servletContext.getResourceAsStream("/WEB-INF/dcenter/" + name)) {
            if (asset == null) {
                response.sendError(HttpServletResponse.SC_NOT_FOUND);
                return;
            }
            asset.transferTo(response.getOutputStream());
        }
    }

    @RequestMapping(value = "/api/config", method = RequestMethod.GET)
    @ResponseBody
    public JsonNode config(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        DashboardClient client = client();
        if (client == null) {
            return JsonNodeFactory.instance.objectNode();
        }
        try {
            return client.config();
        } catch (IOException ex) {
            return unavailable(response);
        }
    }

    @RequestMapping(value = "/api/status", method = RequestMethod.GET)
    @ResponseBody
    public Object status(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        DashboardClient client = client();
        if (client == null) {
            Map<String, Object> states = new LinkedHashMap<>();
            for (String service : SERVICES) {
                states.put(service, Collections.singletonMap("status", "not_monitored"));
            }
            return states;
        }
        try {
            return client.status();
        } catch (IOException ex) {
            return unavailable(response);
        }
    }

    private JsonNode unavailable(HttpServletResponse response) {
        LOG.warn("Could not read the D-Center dashboard service");
        response.setStatus(HttpStatus.BAD_GATEWAY.value());
        return JsonNodeFactory.instance.objectNode();
    }

    private DashboardClient client() {
        String url = System.getenv("DCENTER_DASHBOARD_URL");
        if (url == null || url.trim().isEmpty()) {
            url = configuredDashboardUrl;
        }
        return url == null || url.trim().isEmpty() ? null : new DashboardClient(url);
    }
}
