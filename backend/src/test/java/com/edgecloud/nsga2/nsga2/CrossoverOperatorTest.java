package com.edgecloud.nsga2.nsga2;

import org.junit.jupiter.api.Test;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;

public class CrossoverOperatorTest {

    @Test
    public void testCrossoverSingleTaskDoesNotCrash() {
        CrossoverOperator crossoverOperator = new CrossoverOperator();
        Chromosome parent1 = new Chromosome(new int[]{0});
        Chromosome parent2 = new Chromosome(new int[]{1});

        assertDoesNotThrow(() -> {
            Chromosome[] children = crossoverOperator.crossover(parent1, parent2, 0.85, new Random(42L));
            assertNotNull(children);
            assertEquals(2, children.length);
            assertEquals(1, children[0].getGenes().length);
            assertEquals(1, children[1].getGenes().length);
        });
    }

    @Test
    public void testCrossoverMultiTask() {
        CrossoverOperator crossoverOperator = new CrossoverOperator();
        Chromosome parent1 = new Chromosome(new int[]{0, 0, 0, 0, 0});
        Chromosome parent2 = new Chromosome(new int[]{1, 1, 1, 1, 1});

        Chromosome[] children = crossoverOperator.crossover(parent1, parent2, 1.0, new Random(42L));
        assertNotNull(children);
        assertEquals(5, children[0].getGenes().length);
        assertEquals(5, children[1].getGenes().length);
    }
}
