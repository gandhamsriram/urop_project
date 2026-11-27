package com.edgecloud.nsga2.nsga2.enhanced;

import com.edgecloud.nsga2.nsga2.ServerWrapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

public class EnvironmentChangeDetectorTest {

    private EnvironmentChangeDetector detector;
    private List<ServerWrapper> baseServers;

    private static ServerWrapper server(String id, String name, String type,
                                        double cpu, double ram, double storage, double bw) {
        ServerWrapper s = new ServerWrapper();
        s.setId(id);
        s.setName(name);
        s.setServerType(type);
        s.setCpu(cpu);
        s.setRam(ram);
        s.setStorage(storage);
        s.setBandwidth(bw);
        s.setUnitCost(0.02);
        s.setProcessingPower(25.0);
        s.setIdlePower(5.0);
        return s;
    }

    @BeforeEach
    public void setUp() {
        detector = new EnvironmentChangeDetector();
        baseServers = List.of(
                server("e1", "Edge-A", "EDGE", 2.4, 8.0, 128.0, 100.0),
                server("e2", "Edge-B", "EDGE", 3.0, 16.0, 256.0, 250.0),
                server("c1", "Cloud-A", "CLOUD", 3.4, 32.0, 1024.0, 1000.0));
    }

    @Test
    public void testNoChangeGivesNoSeverity() {
        List<EnvironmentChange> changes = detector.detect(50, 50, baseServers, baseServers, 0, 0.1, 0.35);
        assertTrue(changes.isEmpty());
        assertEquals(ChangeSeverity.NONE, detector.overallSeverity(changes));
    }

    @Test
    public void testMildWorkloadChange() {
        List<EnvironmentChange> changes = detector.detect(50, 54, baseServers, baseServers, 0, 0.1, 0.35);
        assertFalse(changes.isEmpty());
        assertEquals(ChangeSeverity.MILD, detector.overallSeverity(changes));
    }

    @Test
    public void testSevereWorkloadChange() {
        List<EnvironmentChange> changes = detector.detect(50, 100, baseServers, baseServers, 0, 0.1, 0.35);
        assertEquals(ChangeSeverity.SEVERE, detector.overallSeverity(changes));
    }

    @Test
    public void testNodeFailureDetected() {
        List<ServerWrapper> reduced = List.of(baseServers.get(1), baseServers.get(2));
        List<EnvironmentChange> changes = detector.detect(50, 50, baseServers, reduced, 1, 0.1, 0.35);
        assertTrue(changes.stream().anyMatch(c -> "NODE_FAILURE".equals(c.getChangeType())));
        // 1 removed + 1 failed out of 3 -> magnitude capped at 1.0 -> SEVERE
        assertEquals(ChangeSeverity.SEVERE, detector.overallSeverity(changes));
    }

    @Test
    public void testCapacityChangeDetected() {
        List<ServerWrapper> degraded = List.of(
                server("e1", "Edge-A", "EDGE", 1.2, 4.0, 64.0, 50.0),
                baseServers.get(1), baseServers.get(2));
        List<EnvironmentChange> changes = detector.detect(50, 50, baseServers, degraded, 0, 0.1, 0.35);
        assertTrue(changes.stream().anyMatch(c -> "CAPACITY_CHANGE".equals(c.getChangeType())));
        assertTrue(changes.stream().anyMatch(c -> "BANDWIDTH_CHANGE".equals(c.getChangeType())));
    }

    @Test
    public void testReuseFractionAdaptsToSeverity() {
        assertEquals(0.3, detector.adaptReuseFraction(0.3, ChangeSeverity.MILD), 1e-9);
        assertEquals(0.18, detector.adaptReuseFraction(0.3, ChangeSeverity.MODERATE), 1e-9);
        assertEquals(0.09, detector.adaptReuseFraction(0.3, ChangeSeverity.SEVERE), 1e-9);
    }
}
