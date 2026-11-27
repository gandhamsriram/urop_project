package com.edgecloud.nsga2.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Represents a mobile device that has explicitly registered with the backend
 * via the /api/devices/register endpoint.
 *
 * A device is considered CONNECTED only when:
 *  - It has sent a registration request within the heartbeat window (60 s).
 *  - Its status field is "connected".
 *
 * It is NOT considered connected merely because old phone-sourced tasks
 * happen to exist in MongoDB.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "connected_devices")
public class ConnectedDevice {

    @Id
    private String id;

    /** Client-supplied unique identifier (e.g. "phone_A"). */
    @Indexed(unique = true)
    private String deviceId;

    /** Human-readable name the user typed on the mobile page. */
    private String deviceName;

    /** e.g. "iPhone 14 Pro", "Samsung Galaxy S22" */
    private String deviceModel;

    /** "connected" | "disconnected" | "idle" */
    private String status;

    /** Epoch-ms timestamp of the most recent registration or heartbeat. */
    private long lastSeenTimestamp;

    /** Epoch-ms timestamp of initial registration. */
    private long registeredAt;

    /** Number of IoT tasks this device has sent in the current session. */
    private long taskCount;
}
