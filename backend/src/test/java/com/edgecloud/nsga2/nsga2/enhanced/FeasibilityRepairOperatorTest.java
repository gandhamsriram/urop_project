package com.edgecloud.nsga2.nsga2.enhanced;

import com.edgecloud.nsga2.model.Task;
import com.edgecloud.nsga2.nsga2.Chromosome;
import com.edgecloud.nsga2.nsga2.ServerWrapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Random;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

public class FeasibilityRepairOperatorTest {

    private FeasibilityRepairOperator repairOperator;
    private List<Task> tasks;
    private List<ServerWrapper> servers;

    private static ServerWrapper server(String id, String name, double ram, double storage) {
        ServerWrapper s = new ServerWrapper();
        s.setId(id);
        s.setName(name);
        s.setServerType("EDGE");
        s.setCpu(4.0);
        s.setRam(ram);
        s.setStorage(storage);
        s.setBandwidth(100.0);
        s.setUnitCost(0.02);
        s.setProcessingPower(25.0);
        s.setIdlePower(5.0);
        return s;
    }

    @BeforeEach
    public void setUp() {
        repairOperator = new FeasibilityRepairOperator();
        servers = List.of(
                server("e1", "Edge-A", 8.0, 128.0),
                server("e2", "Edge-B", 8.0, 128.0));
        tasks = List.of(
                new Task(null, "TASK-0001", 1.0, 2.0, 5.0, 10.0, 500.0, 3, 50.0, "synthetic", null),
                new Task(null, "TASK-0002", 1.0, 2.0, 5.0, 10.0, 500.0, 3, 50.0, "synthetic", null));
    }

    @Test
    public void testFailedServerTasksAreReassigned() {
        Chromosome c = new Chromosome(new int[]{0, 0});
        FeasibilityRepairOperator.RepairReport report =
                repairOperator.repair(c, tasks, servers, Set.of(0), new Random(42L));
        assertEquals(2, report.getRepairedCount());
        assertEquals(0, report.getUnrepairedCount());
        assertArrayEquals(new int[]{1, 1}, c.getGenes());
    }

    @Test
    public void testOutOfRangeGenesAreRepaired() {
        Chromosome c = new Chromosome(new int[]{5, -1});
        FeasibilityRepairOperator.RepairReport report =
                repairOperator.repair(c, tasks, servers, Set.of(), new Random(42L));
        assertEquals(2, report.getRepairedCount());
        assertEquals(0, report.getUnrepairedCount());
        assertTrue(c.getGenes()[0] >= 0 && c.getGenes()[0] < 2);
        assertTrue(c.getGenes()[1] >= 0 && c.getGenes()[1] < 2);
    }

    @Test
    public void testValidPlacementsAreUntouched() {
        Chromosome c = new Chromosome(new int[]{0, 1});
        FeasibilityRepairOperator.RepairReport report =
                repairOperator.repair(c, tasks, servers, Set.of(), new Random(42L));
        assertEquals(0, report.getRepairedCount());
        assertEquals(0, report.getMigrations());
        assertArrayEquals(new int[]{0, 1}, c.getGenes());
    }

    @Test
    public void testAllServersFailedReportsUnrepaired() {
        Chromosome c = new Chromosome(new int[]{0, 1});
        FeasibilityRepairOperator.RepairReport report =
                repairOperator.repair(c, tasks, servers, Set.of(0, 1), new Random(42L));
        assertEquals(2, report.getUnrepairedCount());
    }

    @Test
    public void testCountInfeasible() {
        Chromosome ok = new Chromosome(new int[]{0, 1});
        assertEquals(0, repairOperator.countInfeasible(ok, tasks, servers, Set.of()));
        Chromosome bad = new Chromosome(new int[]{0, 1});
        assertEquals(2, repairOperator.countInfeasible(bad, tasks, servers, Set.of(0, 1)));
    }
}
