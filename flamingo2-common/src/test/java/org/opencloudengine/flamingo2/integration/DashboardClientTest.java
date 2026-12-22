package org.opencloudengine.flamingo2.integration;

import com.sun.net.httpserver.HttpServer;
import org.junit.Test;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.fail;

public class DashboardClientTest {
    @Test
    public void readsCephStatusAndRejectsRedirects() throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/gateway/api/status/ceph", exchange -> {
            byte[] body = "{\"status\":\"online\",\"capacity\":{\"used\":10,\"total\":20}}"
                    .getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, body.length);
            try (java.io.OutputStream output = exchange.getResponseBody()) {
                output.write(body);
            }
        });
        server.createContext("/gateway/api/status", exchange -> {
            exchange.getResponseHeaders().set("Location", "/gateway/api/status/ceph");
            exchange.sendResponseHeaders(302, -1);
            exchange.close();
        });

        server.start();
        try {
            DashboardClient client = new DashboardClient("http://127.0.0.1:" + server.getAddress().getPort() + "/gateway/");
            assertEquals(20L, client.cephStatus().path("capacity").path("total").asLong());
            try {
                client.status();
                fail("The client must reject redirects");
            } catch (IOException expected) {
                assertEquals("Dashboard HTTP request failed", expected.getMessage());
            }
        } finally {
            server.stop(0);
        }
    }
}
