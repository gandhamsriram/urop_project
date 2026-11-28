package com.edgecloud.nsga2.service;

import com.edgecloud.nsga2.model.CloudServer;
import com.edgecloud.nsga2.repository.CloudServerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import jakarta.annotation.PostConstruct;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

@Service
@RequiredArgsConstructor
public class CloudServerService {

    private final CloudServerRepository cloudServerRepository;
    private final AtomicLong serverVersion = new AtomicLong(1L);

    @PostConstruct
    public void initDefaultServers() {
        if (cloudServerRepository.count() == 0) {
            CloudServer cs1 = new CloudServer(null, "Cloud-AWS-c5.xlarge", 3.4, 32.0, 1024.0, 1000.0, 0.17, 150.0, 40.0);
            CloudServer cs2 = new CloudServer(null, "Cloud-Azure-F8s", 3.7, 64.0, 2048.0, 2000.0, 0.34, 250.0, 60.0);
            cloudServerRepository.saveAll(Arrays.asList(cs1, cs2));
        }
    }

    public List<CloudServer> getAllCloudServers() {
        return cloudServerRepository.findAll();
    }

    public Optional<CloudServer> getCloudServerById(String id) {
        return cloudServerRepository.findById(id);
    }

    public CloudServer saveCloudServer(CloudServer server) {
        CloudServer saved = cloudServerRepository.save(server);
        serverVersion.incrementAndGet();
        return saved;
    }

    public CloudServer updateCloudServer(String id, CloudServer updatedServer) {
        updatedServer.setId(id);
        CloudServer saved = cloudServerRepository.save(updatedServer);
        serverVersion.incrementAndGet();
        return saved;
    }

    public void deleteCloudServer(String id) {
        cloudServerRepository.deleteById(id);
        serverVersion.incrementAndGet();
    }

    public long getServerVersion() {
        return serverVersion.get();
    }

    public long getCount() {
        return cloudServerRepository.count();
    }
}
