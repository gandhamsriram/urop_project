package com.edgecloud.nsga2.nsga2;

import com.edgecloud.nsga2.model.CloudServer;
import com.edgecloud.nsga2.model.EdgeServer;
import com.edgecloud.nsga2.model.Task;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

public class NSGA2OptimizerTest {

    private NSGA2Optimizer optimizer;
    private List<Task> tasks;
    private List<ServerWrapper> servers;

    @BeforeEach
    public void setUp() {
        FitnessEvaluator fitnessEvaluator = new FitnessEvaluator();
        NonDominatedSorter sorter = new NonDominatedSorter();
        CrowdingDistanceCalculator crowdingCalc = new CrowdingDistanceCalculator();
        TournamentSelector selector = new TournamentSelector();
        CrossoverOperator crossover = new CrossoverOperator();
        MutationOperator mutation = new MutationOperator();
        KneePointSelector kneeSelector = new KneePointSelector();

        optimizer = new NSGA2Optimizer(
                fitnessEvaluator, sorter, crowdingCalc, selector, crossover, mutation, kneeSelector
        );

        EdgeServer es = new EdgeServer("1", "Edge-Node-1", 2.4, 8.0, 128.0, 100.0, 20.0, 4.0);
        CloudServer cs = new CloudServer("2", "Cloud-Node-1", 3.4, 32.0, 1024.0, 1000.0, 0.17, 150.0, 40.0);
        servers = List.of(new ServerWrapper(es), new ServerWrapper(cs));

        tasks = List.of(
                new Task(null, "TASK-0001", 1.0, 2.0, 5.0, 10.0, 500.0, 3, 50.0, "synthetic", null),
                new Task(null, "TASK-0002", 2.0, 4.0, 10.0, 20.0, 800.0, 4, 100.0, "synthetic", null)
        );
    }

    @Test
    public void testRunOptimizationReturnsParetoFront() {
        List<Chromosome> paretoFront = optimizer.runOptimization(
                tasks, servers, 20, 10, 0.85, 0.05, 42L
        );

        assertNotNull(paretoFront);
        assertFalse(paretoFront.isEmpty());
        for (Chromosome c : paretoFront) {
            assertEquals(1, c.getRank());
        }

        Chromosome kneePoint = optimizer.getKneePointSelector().selectKneePoint(paretoFront);
        assertNotNull(kneePoint);
    }

    @Test
    public void testRunOptimizationSingleTask() {
        List<Task> singleTask = List.of(tasks.get(0));
        List<Chromosome> paretoFront = optimizer.runOptimization(
                singleTask, servers, 10, 5, 0.85, 0.05, 42L
        );

        assertNotNull(paretoFront);
        assertFalse(paretoFront.isEmpty());
    }
}
