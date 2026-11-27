package com.edgecloud.nsga2.nsga2.enhanced;

import com.edgecloud.nsga2.model.CloudServer;
import com.edgecloud.nsga2.model.EdgeServer;
import com.edgecloud.nsga2.model.Task;
import com.edgecloud.nsga2.nsga2.Chromosome;
import com.edgecloud.nsga2.nsga2.CrossoverOperator;
import com.edgecloud.nsga2.nsga2.CrowdingDistanceCalculator;
import com.edgecloud.nsga2.nsga2.FitnessEvaluator;
import com.edgecloud.nsga2.nsga2.KneePointSelector;
import com.edgecloud.nsga2.nsga2.MutationOperator;
import com.edgecloud.nsga2.nsga2.NonDominatedSorter;
import com.edgecloud.nsga2.nsga2.ServerWrapper;
import com.edgecloud.nsga2.nsga2.TournamentSelector;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

public class EnhancedNSGA2OptimizerTest {

    private EnhancedNSGA2Optimizer optimizer;
    private List<Task> tasks;
    private List<ServerWrapper> servers;

    @BeforeEach
    public void setUp() {
        FitnessEvaluator fitnessEvaluator = new FitnessEvaluator();
        optimizer = new EnhancedNSGA2Optimizer(
                fitnessEvaluator,
                new NonDominatedSorter(),
                new CrowdingDistanceCalculator(),
                new TournamentSelector(),
                new CrossoverOperator(),
                new MutationOperator(),
                new KneePointSelector(),
                new EnvironmentChangeDetector(),
                new FeasibilityRepairOperator(),
                new DiversityMonitor());

        EdgeServer es = new EdgeServer("1", "Edge-Node-1", 2.4, 8.0, 128.0, 100.0, 20.0, 4.0);
        CloudServer cs = new CloudServer("2", "Cloud-Node-1", 3.4, 32.0, 1024.0, 1000.0, 0.17, 150.0, 40.0);
        servers = List.of(new ServerWrapper(es), new ServerWrapper(cs));

        tasks = new ArrayList<>(List.of(
                new Task(null, "TASK-0001", 1.0, 2.0, 5.0, 10.0, 500.0, 3, 50.0, "synthetic", null),
                new Task(null, "TASK-0002", 2.0, 4.0, 10.0, 20.0, 800.0, 4, 100.0, "synthetic", null)));
    }

    private EnhancedNSGA2Result runCold() {
        return optimizer.runEnhanced(tasks, servers, 20, 10, 0.85, 0.05, 0.01, 0.2,
                0.3, true, Set.of(), null, -1, null, 0.1, 0.35, 42L);
    }

    @Test
    public void testColdStartProducesParetoFront() {
        EnhancedNSGA2Result result = runCold();
        assertNotNull(result.getParetoFront());
        assertFalse(result.getParetoFront().isEmpty());
        assertNotNull(result.getRecommended());
        assertEquals(ChangeSeverity.NONE, result.getChangeSeverity());
        assertEquals(0, result.getReusedCount());
        assertTrue(result.getDiversityScore() >= 0.0 && result.getDiversityScore() <= 1.0);
        assertTrue(result.getMutationRateUsed() >= 0.01 && result.getMutationRateUsed() <= 0.2);
    }

    @Test
    public void testWarmStartReusesArchivedSolutions() {
        EnhancedNSGA2Result first = runCold();
        assertFalse(first.getParetoFront().isEmpty());

        EnhancedNSGA2Result second = optimizer.runEnhanced(tasks, servers, 20, 10, 0.85, 0.05,
                0.01, 0.2, 0.5, true, Set.of(),
                first.getParetoFront(), tasks.size(), servers, 0.1, 0.35, 42L);

        assertFalse(second.getParetoFront().isEmpty());
        assertNotNull(second.getRecommended());
        assertTrue(second.getReusedCount() > 0);
        // Identical environment -> no change detected, full reuse applies.
        assertEquals(ChangeSeverity.NONE, second.getChangeSeverity());
    }

    @Test
    public void testFailedServerGenesAreRepaired() {
        EnhancedNSGA2Result first = runCold();

        // Simulate an environment where server 0 failed: warm-start genes
        // pointing at 0 must be repaired, not carried over verbatim.
        EnhancedNSGA2Result second = optimizer.runEnhanced(tasks, servers, 20, 10, 0.85, 0.05,
                0.01, 0.2, 0.5, true, Set.of(0),
                first.getParetoFront(), tasks.size(), servers, 0.1, 0.35, 42L);

        assertNotNull(second.getRecommended());
        // With server 0 failed, a valid recommendation keeps every task off it.
        for (int gene : second.getRecommended().getGenes()) {
            assertNotEquals(0, gene);
        }
    }

    @Test
    public void testWorkloadGrowthResizesArchive() {
        EnhancedNSGA2Result first = runCold();

        List<Task> grown = new ArrayList<>(tasks);
        grown.add(new Task(null, "TASK-0003", 1.5, 1.0, 2.0, 5.0, 600.0, 2, 40.0, "synthetic", null));

        EnhancedNSGA2Result second = optimizer.runEnhanced(grown, servers, 20, 10, 0.85, 0.05,
                0.01, 0.2, 0.5, true, Set.of(),
                first.getParetoFront(), tasks.size(), servers, 0.1, 0.35, 42L);

        assertNotNull(second.getRecommended());
        assertEquals(3, second.getRecommended().getGenes().length);
        assertFalse(second.getDetectedChanges().isEmpty());
    }

    @Test
    public void testDiversityMonitorBounds() {
        DiversityMonitor monitor = new DiversityMonitor();
        List<Chromosome> pop = new ArrayList<>();
        pop.add(new Chromosome(new int[]{0, 0}));
        pop.add(new Chromosome(new int[]{0, 1}));
        pop.add(new Chromosome(new int[]{1, 1}));
        double diversity = monitor.computeGeneDiversity(pop);
        assertTrue(diversity > 0.0 && diversity <= 1.0);

        double boosted = monitor.adaptMutationRate(0.05, 0.01, 0.2, 0.0, ChangeSeverity.SEVERE);
        assertTrue(boosted > 0.05 && boosted <= 0.2);
        double relaxed = monitor.adaptMutationRate(0.05, 0.01, 0.2, 1.0, ChangeSeverity.MILD);
        assertTrue(relaxed >= 0.01 && relaxed <= 0.2);
    }

    @Test
    public void testEmptyInputReturnsEmptyFront() {
        EnhancedNSGA2Result result = optimizer.runEnhanced(Collections.emptyList(), servers,
                10, 5, 0.85, 0.05, 0.01, 0.2, 0.3, true, Set.of(),
                null, -1, null, 0.1, 0.35, 42L);
        assertTrue(result.getParetoFront().isEmpty());
    }
}
