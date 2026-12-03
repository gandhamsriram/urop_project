package com.edgecloud.nsga2;

import org.apache.catalina.connector.Connector;
import org.apache.coyote.http11.Http11NioProtocol;
import org.apache.tomcat.util.net.SSLHostConfig;
import org.apache.tomcat.util.net.SSLHostConfigCertificate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.web.embedded.tomcat.TomcatServletWebServerFactory;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.ResourceUtils;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.file.Files;

/**
 * Adds a second Tomcat connector that listens on HTTPS port 8443
 * using the self-signed certificate in edgecloud-ssl.p12.
 *
 * Uses Tomcat 10.1's SSLHostConfig and SSLHostConfigCertificate API.
 * Port 8080 (primary) stays as plain HTTP so the Vite proxy and
 * desktop dashboard continue to work without any changes.
 */
@Configuration
@ConditionalOnProperty(name = "ssl.enabled", havingValue = "true", matchIfMissing = true)
public class HttpsConnectorConfig {

    @Value("${ssl.https.port:8443}")
    private int httpsPort;

    @Value("${ssl.keystore.path:classpath:edgecloud-ssl.p12}")
    private String keystorePath;

    @Value("${ssl.keystore.password:edgecloud2026}")
    private String keystorePassword;

    @Value("${ssl.keystore.type:PKCS12}")
    private String keystoreType;

    @Value("${ssl.keystore.alias:edgecloud}")
    private String keystoreAlias;

    @Bean
    public WebServerFactoryCustomizer<TomcatServletWebServerFactory> httpsConnectorCustomizer() {
        return factory -> {
            try {
                factory.addAdditionalTomcatConnectors(createHttpsConnector());
            } catch (Exception e) {
                throw new RuntimeException("Failed to configure HTTPS connector on port " + httpsPort, e);
            }
        };
    }

    private Connector createHttpsConnector() throws Exception {
        File keystoreFile = resolveKeystoreFile();

        Connector connector = new Connector(Http11NioProtocol.class.getName());
        connector.setScheme("https");
        connector.setSecure(true);
        connector.setPort(httpsPort);

        Http11NioProtocol protocol = (Http11NioProtocol) connector.getProtocolHandler();
        protocol.setSSLEnabled(true);

        SSLHostConfig sslHostConfig = new SSLHostConfig();
        SSLHostConfigCertificate certificate = new SSLHostConfigCertificate(
                sslHostConfig, SSLHostConfigCertificate.Type.RSA);
        certificate.setCertificateKeystoreFile(keystoreFile.getAbsolutePath());
        certificate.setCertificateKeystorePassword(keystorePassword);
        certificate.setCertificateKeyPassword(keystorePassword);
        certificate.setCertificateKeystoreType(keystoreType);
        certificate.setCertificateKeyAlias(keystoreAlias);

        sslHostConfig.addCertificate(certificate);
        connector.addSslHostConfig(sslHostConfig);

        return connector;
    }

    private File resolveKeystoreFile() throws Exception {
        if (keystorePath.startsWith("classpath:")) {
            String resource = keystorePath.substring("classpath:".length());
            try (InputStream is = getClass().getClassLoader().getResourceAsStream(resource)) {
                if (is == null) {
                    throw new IllegalStateException("Keystore not found on classpath: " + resource);
                }
                File tmp = Files.createTempFile("edgecloud-ssl-", ".p12").toFile();
                tmp.deleteOnExit();
                try (FileOutputStream out = new FileOutputStream(tmp)) {
                    is.transferTo(out);
                }
                return tmp;
            }
        }
        return ResourceUtils.getFile(keystorePath);
    }
}
