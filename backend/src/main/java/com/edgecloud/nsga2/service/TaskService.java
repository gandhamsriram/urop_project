package com.edgecloud.nsga2.service;

import com.edgecloud.nsga2.dto.DeviceInfoDTO;
import com.edgecloud.nsga2.dto.LiveCaptureRequest;
import com.edgecloud.nsga2.dto.TaskGenerationRequest;
import com.edgecloud.nsga2.model.Task;
import com.edgecloud.nsga2.repository.TaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import jakarta.annotation.PostConstruct;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TaskService {

    private final TaskRepository taskRepository;
    private final AtomicLong workloadVersion = new AtomicLong(1L);

    /** Lazy to avoid circular dependency: DeviceService → (none), TaskService → DeviceService */
    @Lazy
    @Autowired
    private DeviceService deviceService;

    @PostConstruct
    public void initDefaultTasks() {
        if (taskRepository.count() == 0) {
            generateTasks(new TaskGenerationRequest(50, "LOW"));
        }
    }

    public List<Task> getAllTasks() {
        return taskRepository.findAll();
    }

    public List<Task> generateTasks(TaskGenerationRequest request) {
        taskRepository.deleteAll();
        int count = request.getCount();
        if ("LOW".equalsIgnoreCase(request.getPreset())) {
            count = 50;
        } else if ("MEDIUM".equalsIgnoreCase(request.getPreset())) {
            count = 500;
        } else if ("HIGH".equalsIgnoreCase(request.getPreset())) {
            count = 5000;
        }

        Random random = new Random(42L); // Fixed seed for reproducible research benchmarks
        List<Task> tasks = new ArrayList<>();

        for (int i = 1; i <= count; i++) {
            double cpuReq = Math.round((0.5 + random.nextDouble() * 4.5) * 100.0) / 100.0;     // 0.5 - 5.0 GHz cycles
            double ramReq = Math.round((0.1 + random.nextDouble() * 3.9) * 100.0) / 100.0;     // 0.1 - 4.0 GB
            double storageReq = Math.round((0.5 + random.nextDouble() * 9.5) * 100.0) / 100.0; // 0.5 - 10.0 GB
            double taskSize = Math.round((1.0 + random.nextDouble() * 49.0) * 100.0) / 100.0;  // 1 - 50 MB
            double deadline = Math.round(50.0 + random.nextDouble() * 950.0);                 // 50 - 1000 ms
            int priority = 1 + random.nextInt(5);                                            // Priority 1 to 5
            double executionTime = Math.round(10.0 + random.nextDouble() * 290.0);             // 10 - 300 ms

            Task task = new Task(
                    null,
                    "TASK-" + String.format("%04d", i),
                    cpuReq,
                    ramReq,
                    storageReq,
                    taskSize,
                    deadline,
                    priority,
                    executionTime,
                    "synthetic",
                    null
            );
            tasks.add(task);
        }

        List<Task> saved = taskRepository.saveAll(tasks);
        workloadVersion.incrementAndGet();
        return saved;
    }

    public List<Task> uploadTasksFromCsv(MultipartFile file) {
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            taskRepository.deleteAll();
            List<Task> tasks = new ArrayList<>();
            String line;
            boolean firstLine = true;
            int counter = 1;

            while ((line = reader.readLine()) != null) {
                if (line.trim().isEmpty()) continue;
                if (firstLine) {
                    firstLine = false;
                    // Skip header line if present
                    if (line.toLowerCase().contains("taskid") || line.toLowerCase().contains("cpurequirement")) {
                        continue;
                    }
                }

                String[] parts = line.split(",");
                if (parts.length >= 7) {
                    try {
                        String taskId = parts[0].trim();
                        if (taskId.isEmpty()) taskId = "TASK-" + String.format("%04d", counter);
                        double cpuReq = Double.parseDouble(parts[1].trim());
                        double ramReq = Double.parseDouble(parts[2].trim());
                        double storageReq = Double.parseDouble(parts[3].trim());
                        double taskSize = Double.parseDouble(parts[4].trim());
                        double deadline = Double.parseDouble(parts[5].trim());
                        int priority = Integer.parseInt(parts[6].trim());
                        double execTime = parts.length >= 8 && !parts[7].trim().isEmpty() ? Double.parseDouble(parts[7].trim()) : (cpuReq * 50.0);

                        Task task = new Task(null, taskId, cpuReq, ramReq, storageReq, taskSize, deadline, priority, execTime, "csv", null);
                        tasks.add(task);
                        counter++;
                    } catch (NumberFormatException nfe) {
                        // Skip unparseable non-header numeric lines
                    }
                }
            }
            if (tasks.isEmpty()) {
                throw new IllegalArgumentException("No valid task records found in CSV file.");
            }
            List<Task> saved = taskRepository.saveAll(tasks);
            workloadVersion.incrementAndGet();
            return saved;
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse CSV file: " + e.getMessage(), e);
        }
    }

    /**
     * Creates a Task from a mobile phone live capture event.
     * Maps sensor type to realistic IoT task resource requirements.
     */
    public Task createFromLiveCapture(LiveCaptureRequest request) {
        Random random = new Random();
        double cpuReq, ramReq, storageReq, taskSize, deadline, executionTime;
        int priority;

        String sensor = request.getSensor() != null ? request.getSensor().toLowerCase() : "accelerometer";
        taskSize = Math.max(request.getSizeBytes() / 1024.0, 0.01); // Convert bytes to KB, use as MB proxy

        switch (sensor) {
            case "camera":
                cpuReq = Math.round((2.0 + random.nextDouble() * 2.0) * 100.0) / 100.0;   // 2.0 - 4.0
                ramReq = Math.round((1.0 + random.nextDouble() * 1.0) * 100.0) / 100.0;   // 1.0 - 2.0
                storageReq = Math.round((2.0 + random.nextDouble() * 3.0) * 100.0) / 100.0;
                deadline = 500.0;
                priority = 3;
                executionTime = Math.round(50.0 + random.nextDouble() * 150.0);
                break;
            case "gps":
                cpuReq = Math.round((0.3 + random.nextDouble() * 0.5) * 100.0) / 100.0;   // 0.3 - 0.8
                ramReq = Math.round((0.1 + random.nextDouble() * 0.1) * 100.0) / 100.0;   // 0.1 - 0.2
                storageReq = Math.round((0.1 + random.nextDouble() * 0.5) * 100.0) / 100.0;
                deadline = 300.0;
                priority = 2;
                executionTime = Math.round(10.0 + random.nextDouble() * 50.0);
                break;
            case "accelerometer":
            case "gyroscope":
            default:
                cpuReq = Math.round((0.5 + random.nextDouble() * 0.5) * 100.0) / 100.0;   // 0.5 - 1.0
                ramReq = Math.round((0.1 + random.nextDouble() * 0.2) * 100.0) / 100.0;   // 0.1 - 0.3
                storageReq = Math.round((0.1 + random.nextDouble() * 0.4) * 100.0) / 100.0;
                deadline = 100.0;
                priority = 4;
                executionTime = Math.round(5.0 + random.nextDouble() * 30.0);
                break;
        }

        long taskNum = taskRepository.count() + 1;
        String taskId = "PHONE-" + String.format("%04d", taskNum);

        Task task = new Task(
                null, taskId, cpuReq, ramReq, storageReq,
                Math.round(taskSize * 100.0) / 100.0,
                deadline, priority, executionTime,
                "phone", request.getDeviceId()
        );

        Task saved = taskRepository.save(task);
        workloadVersion.incrementAndGet();
        // Update the device's task count in the ConnectedDevice collection
        if (request.getDeviceId() != null && !request.getDeviceId().isBlank()) {
            try {
                deviceService.incrementTaskCount(request.getDeviceId());
            } catch (Exception ignored) {
                // DeviceService is best-effort; never fail a task save because of it
            }
        }
        return saved;
    }

    /**
     * Returns info about distinct devices that have sent phone-sourced tasks.
     * Kept for backward compatibility — the new DeviceController no longer calls this.
     */
    public List<DeviceInfoDTO> getDistinctDevices() {
        List<Task> allTasks = taskRepository.findAll();
        Map<String, List<Task>> grouped = allTasks.stream()
                .filter(t -> "phone".equalsIgnoreCase(t.getSource()) && t.getDeviceId() != null)
                .collect(Collectors.groupingBy(Task::getDeviceId));

        List<DeviceInfoDTO> devices = new ArrayList<>();
        for (Map.Entry<String, List<Task>> entry : grouped.entrySet()) {
            devices.add(new DeviceInfoDTO(
                    entry.getKey(),
                    entry.getValue().size(),
                    System.currentTimeMillis()
            ));
        }
        return devices;
    }

    public void clearAllTasks() {
        taskRepository.deleteAll();
        workloadVersion.incrementAndGet();
    }

    public long getWorkloadVersion() {
        return workloadVersion.get();
    }

    public long getTaskCount() {
        return taskRepository.count();
    }
}
