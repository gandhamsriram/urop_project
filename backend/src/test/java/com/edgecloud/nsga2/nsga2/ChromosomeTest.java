package com.edgecloud.nsga2.nsga2;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

public class ChromosomeTest {

    @Test
    public void testDominatesFourObjectives() {
        Chromosome c1 = new Chromosome(new int[]{0, 1});
        c1.setTotalLatency(100.0);
        c1.setTotalEnergy(50.0);
        c1.setTotalCost(0.10);
        c1.setAverageUtilization(80.0);

        Chromosome c2 = new Chromosome(new int[]{0, 1});
        c2.setTotalLatency(120.0); // worse latency
        c2.setTotalEnergy(50.0);
        c2.setTotalCost(0.10);
        c2.setAverageUtilization(80.0);

        assertTrue(c1.dominates(c2));
        assertFalse(c2.dominates(c1));
    }

    @Test
    public void testDominatesUtilizationDifference() {
        Chromosome c1 = new Chromosome(new int[]{0});
        c1.setTotalLatency(100.0);
        c1.setTotalEnergy(50.0);
        c1.setTotalCost(0.10);
        c1.setAverageUtilization(90.0); // better utilization

        Chromosome c2 = new Chromosome(new int[]{0});
        c2.setTotalLatency(100.0);
        c2.setTotalEnergy(50.0);
        c2.setTotalCost(0.10);
        c2.setAverageUtilization(70.0);

        assertTrue(c1.dominates(c2));
        assertFalse(c2.dominates(c1));
    }

    @Test
    public void testNonDominatedTradeoff() {
        Chromosome c1 = new Chromosome(new int[]{0});
        c1.setTotalLatency(80.0); // lower latency
        c1.setTotalEnergy(60.0); // higher energy
        c1.setTotalCost(0.10);
        c1.setAverageUtilization(75.0);

        Chromosome c2 = new Chromosome(new int[]{0});
        c2.setTotalLatency(100.0); // higher latency
        c2.setTotalEnergy(40.0);  // lower energy
        c2.setTotalCost(0.10);
        c2.setAverageUtilization(75.0);

        assertFalse(c1.dominates(c2));
        assertFalse(c2.dominates(c1));
    }
}
