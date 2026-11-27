package com.edgecloud.nsga2.repository;

import com.edgecloud.nsga2.model.ConnectedDevice;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface ConnectedDeviceRepository extends MongoRepository<ConnectedDevice, String> {

    Optional<ConnectedDevice> findByDeviceId(String deviceId);

    List<ConnectedDevice> findByStatus(String status);

    /** Find all devices whose lastSeenTimestamp is newer than the given epoch-ms. */
    List<ConnectedDevice> findByLastSeenTimestampGreaterThan(long epochMs);
}
