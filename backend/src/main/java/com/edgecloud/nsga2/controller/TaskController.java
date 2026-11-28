package com.edgecloud.nsga2.controller;

import com.edgecloud.nsga2.dto.LiveCaptureRequest;
import com.edgecloud.nsga2.dto.TaskGenerationRequest;
import com.edgecloud.nsga2.dto.WorkloadMetadataDTO;
import com.edgecloud.nsga2.model.Task;
import com.edgecloud.nsga2.service.CloudServerService;
import com.edgecloud.nsga2.service.EdgeServerService;
import com.edgecloud.nsga2.service.TaskService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.List;

@RestController
@RequestMapping("/api/tasks")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService taskService;
    private final EdgeServerService edgeServerService;
    private final CloudServerService cloudServerService;

    @GetMapping("/metadata")
    public ResponseEntity<WorkloadMetadataDTO> getWorkloadMetadata() {
        long taskCount = taskService.getTaskCount();
        long edgeCount = edgeServerService.getCount();
        long cloudCount = cloudServerService.getCount();
        long combinedServerVersion = edgeServerService.getServerVersion() + cloudServerService.getServerVersion();
        return ResponseEntity.ok(new WorkloadMetadataDTO(
                taskCount,
                taskService.getWorkloadVersion(),
                edgeCount,
                cloudCount,
                edgeCount + cloudCount,
                combinedServerVersion,
                System.currentTimeMillis()
        ));
    }

    @GetMapping
    public ResponseEntity<List<Task>> getAllTasks() {
        return ResponseEntity.ok(taskService.getAllTasks());
    }

    @PostMapping("/generate")
    public ResponseEntity<List<Task>> generateTasks(@RequestBody TaskGenerationRequest request) {
        return ResponseEntity.ok(taskService.generateTasks(request));
    }

    @PostMapping("/upload")
    public ResponseEntity<List<Task>> uploadTasksFromCsv(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(taskService.uploadTasksFromCsv(file));
    }

    @PostMapping("/live-capture")
    public ResponseEntity<Task> liveCapture(@RequestBody LiveCaptureRequest request) {
        Task task = taskService.createFromLiveCapture(request);
        return ResponseEntity.ok(task);
    }

    @DeleteMapping
    public ResponseEntity<Void> clearAllTasks() {
        taskService.clearAllTasks();
        return ResponseEntity.noContent().build();
    }
}
