package com.edgecloud.nsga2.nsga2;

import com.edgecloud.nsga2.model.EdgeServer;
import com.edgecloud.nsga2.model.CloudServer;
import com.edgecloud.nsga2.model.Task;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

public class FitnessEvaluatorTest {

    private FitnessEvaluator fitnessEvaluator;
    private ServerWrapper edgeWrapper;
    private ServerWrapper cloudWrapper;

    @BeforeEach
    public void setUp() {
        fitnessEvaluator = new FitnessEvaluator();
        EdgeServer es = new EdgeServer("1", "Edge-1", 2.4, 8.0, 128.0, 100.0, 20.0, 4.0);
        CloudServer cs = new CloudServer("2", "Cloud-1", 3.4, 32.0, 1024.0, 1000.0, 0.17, 150.0, 40.0);
        edgeWrapper = new ServerWrapper(es);
        cloudWrapper = new ServerWrapper(cs);
    }

    @Test
    public void testEvaluateSingleTaskOnEdge() {
        Task task = new Task(null, "TASK-0001", 1.0, 2.0, 5.0, 10.0, 500.0, 3, 50.0, "synthetic", null);
        Chromosome chromosome = new Chromosome(new int[]{0});

        fitnessEvaluator.evaluate(chromosome, List.of(task), List.of(edgeWrapper));

        assertTrue(chromosome.getTotalLatency() > 0.0);
        assertTrue(chromosome.getTotalEnergy() > 0.0);
        assertTrue(chromosome.getTotalCost() > 0.0);
        assertTrue(chromosome.getAverageUtilization() > 0.0);
    }

    @Test
    public void testCalculateTaskMetrics() {
        Task task = new Task(null, "TASK-0001", 2.0, 4.0, 10.0, 20.0, 1000.0, 4, 100.0, "synthetic", null);
        FitnessEvaluator.TaskMetrics tm = fitnessEvaluator.calculateTaskMetrics(task, cloudWrapper);

        assertNotNull(tm);
        assertTrue(tm.latency() > 25.0); // includes WAN delay for cloud
        assertTrue(tm.energy() > 0.0);
        assertTrue(tm.cost() > 0.0);
    }
}
