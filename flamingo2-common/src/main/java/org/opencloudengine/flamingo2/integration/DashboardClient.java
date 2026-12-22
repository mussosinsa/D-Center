package org.opencloudengine.flamingo2.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;

public final class DashboardClient {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final int MAX_BYTES = 64 * 1024;
    private final URI base;

    public DashboardClient(String address) {
        URI uri = URI.create(address.trim().replaceFirst("/+$", ""));
        if (!("http".equalsIgnoreCase(uri.getScheme()) || "https".equalsIgnoreCase(uri.getScheme()))
                || uri.getHost() == null || uri.getUserInfo() != null
                || uri.getQuery() != null || uri.getFragment() != null) {
            throw new IllegalArgumentException("Invalid dashboard service URL");
        }
        base = uri;
    }

    public JsonNode config() throws IOException {
        return get("/api/config");
    }

    public JsonNode status() throws IOException {
        return get("/api/status");
    }

    public JsonNode cephStatus() throws IOException {
        return get("/api/status/ceph");
    }

    private JsonNode get(String path) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) URI.create(base.toString() + path).toURL().openConnection();
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(2000);
            connection.setReadTimeout(6000);
            connection.setRequestProperty("Accept", "application/json");
            if (connection.getResponseCode() != 200) {
                throw new IOException("Dashboard HTTP request failed");
            }
            try (InputStream input = connection.getInputStream()) {
                byte[] bytes = input.readNBytes(MAX_BYTES + 1);
                if (bytes.length > MAX_BYTES) {
                    throw new IOException("Dashboard response exceeded the size limit");
                }
                JsonNode json = JSON.readTree(bytes);
                if (json == null || !json.isObject()) {
                    throw new IOException("Invalid dashboard response");
                }
                return json;
            }
        } finally {
            connection.disconnect();
        }
    }
}
