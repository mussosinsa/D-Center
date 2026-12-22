package org.opencloudengine.flamingo2.engine.fs;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

public final class FileSystemUtils {
    private FileSystemUtils() {
    }

    public static String load(String path) {
        try {
            return Files.readString(Path.of(path));
        } catch (IOException ex) {
            throw new org.opencloudengine.flamingo2.core.exception.ServiceException("Cannot load " + path, ex);
        }
    }
}
