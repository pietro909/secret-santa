const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
    shuffle,
    validateParticipants,
    drawAssignments,
    buildMessage,
} = require("../assign");

const people = (n) =>
    Array.from({ length: n }, (_, i) => ({
        name: `P${i}`,
        number: `+39333000${i}`,
    }));

// small deterministic PRNG so failures are reproducible
function seeded(seed) {
    let a = seed >>> 0;
    return (max) => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * max);
    };
}

test("shuffle returns a permutation and leaves the input alone", () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(input);
    assert.deepEqual([...out].sort(), input);
    assert.deepEqual(input, [1, 2, 3, 4, 5, 6]);
});

test("shuffle reaches every permutation about equally often", () => {
    const runs = 60000;
    const counts = new Map();
    for (let i = 0; i < runs; i++) {
        const key = shuffle([0, 1, 2]).join("");
        counts.set(key, (counts.get(key) || 0) + 1);
    }
    assert.equal(counts.size, 6);
    for (const count of counts.values()) {
        // expected 10000 each, std dev ~91: this tolerance is ~9 sigma
        assert.ok(Math.abs(count - runs / 6) < 800, `skewed: ${count}`);
    }
});

test("validation rejects odd counts, too few couples and bad entries", () => {
    assert.throws(() => validateParticipants("nope"), /JSON array/);
    assert.throws(() => validateParticipants(people(7)), /Odd number/);
    assert.throws(() => validateParticipants(people(4)), /At least 3 couples/);
    assert.throws(() => validateParticipants([]), /At least 3 couples/);
    const noNumber = people(6);
    delete noNumber[2].number;
    assert.throws(() => validateParticipants(noNumber), /Participant #3/);
    const blankName = people(6);
    blankName[0].name = "  ";
    assert.throws(() => validateParticipants(blankName), /Participant #1/);
    assert.throws(() => validateParticipants([...people(5), null]), /#6/);
    assert.doesNotThrow(() => validateParticipants(people(6)));
});

test("every draw is a valid secret santa", () => {
    for (const n of [6, 8, 10, 14]) {
        for (let seed = 0; seed < 300; seed++) {
            const list = people(n);
            const draw = drawAssignments(list, { rand: seeded(seed) });
            const idx = (p) => list.indexOf(p);
            const receivedBy = new Map();

            assert.equal(draw.length, n);
            draw.forEach(({ giver, receiver }, position) => {
                assert.equal(idx(giver), position, "one entry per giver");
                assert.notEqual(giver, receiver, "not yourself");
                assert.notEqual(idx(giver) ^ 1, idx(receiver), "not your partner");
                receivedBy.set(receiver, giver);
            });
            assert.equal(receivedBy.size, n, "everybody receives exactly once");
            for (const { giver, receiver } of draw) {
                assert.notEqual(receivedBy.get(giver), receiver, "no mutual swap");
            }
        }
    }
});

test("different seeds give different draws", () => {
    const seen = new Set();
    for (let seed = 0; seed < 50; seed++) {
        const draw = drawAssignments(people(8), { rand: seeded(seed) });
        seen.add(draw.map((d) => d.receiver.name).join());
    }
    assert.ok(seen.size > 10);
});

test("gives up with an error instead of looping forever", () => {
    // a rand that always returns 0 yields one fixed (invalid) permutation
    assert.throws(
        () => drawAssignments(people(6), { rand: () => 0, maxAttempts: 50 }),
        /No valid draw found after 50 attempts/
    );
});

test("buildMessage", () => {
    assert.equal(
        buildMessage({ name: "Ann" }, { name: "Bob" }, 20),
        "Ciao Ann, devi fare il regalo a Bob. Il budget e' 20 euro, buon Natale!"
    );
});
