package com.edgecloud.nsga2.controller;

import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Serves the mobile sensor page at GET /mobile
 * so smartphones can open it via the LAN IP without needing the Vite dev server.
 *
 * Place mobile.html in backend/src/main/resources/static/mobile.html
 * (Spring Boot serves /static/** at root automatically, so /mobile works too).
 * This controller is a belt-and-suspenders fallback for the explicit /mobile path.
 */
@RestController
public class MobilePageController {

    @GetMapping(value = "/mobile", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<byte[]> mobilePage() throws IOException {
        Resource res = new ClassPathResource("static/mobile.html");
        if (!res.exists()) {
            return ResponseEntity.notFound().build();
        }
        byte[] bytes = res.getInputStream().readAllBytes();
        return ResponseEntity.ok()
                .contentType(MediaType.TEXT_HTML)
                .body(bytes);
    }
}
