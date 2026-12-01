const { randomInt } = require("node:crypto");

const MAX_ATTEMPTS = 100000;

/**
 * Fisher-Yates shuffle. Returns a new array, every permutation equally likely.
 *
 * @param {Array} list
 * @param {(max: number) => number} rand uniform integer in [0, max)
 */
function shuffle(list, rand = randomInt) {
    const out = Array.from(list);
    for (let i = out.length - 1; i > 0; i--) {
        const j = rand(i + 1);
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/**
 * Participants are listed in adjacent couples: [A, A's partner, B, B's partner, ...].
 *
 * @param {Array<{name: string, number: string}>} participants
 */
function validateParticipants(participants) {
    if (!Array.isArray(participants)) {
        throw new Error("The participants must be a JSON array.");
    }
    if (participants.length % 2 !== 0) {
        throw new Error(
            `Odd number of participants (${participants.length}): they must come in couples.`
        );
    }
    if (participants.length / 2 < 3) {
        throw new Error(
            `At least 3 couples (6 participants) are required, got ${
                participants.length / 2
            }.`
        );
    }
    participants.forEach((p, i) => {
        const ok =
            p &&
            typeof p.name === "string" &&
            p.name.trim() !== "" &&
            p.number != null &&
            String(p.number).trim() !== "";
        if (!ok) {
            throw new Error(
                `Participant #${i + 1} needs a non-empty "name" and "number".`
            );
        }
    });
}

// receivers[giver] = receiver, all as indexes into the participants list
function isValidDraw(receivers) {
    return receivers.every(
        (receiver, giver) =>
            receiver !== giver && // not yourself
            receiver !== (giver ^ 1) && // not your partner (adjacent couples)
            receivers[receiver] !== giver // no mutual swaps
    );
}

/**
 * Draw who gives to whom: a uniformly random assignment where everybody gives
 * and receives exactly once, nobody draws themselves or their partner, and no
 * two people swap gifts. Done by rejection sampling, which keeps it unbiased.
 *
 * @param {Array<{name: string, number: string}>} participants
 * @returns {Array<{giver: object, receiver: object}>} in participants order
 */
function drawAssignments(
    participants,
    { rand = randomInt, maxAttempts = MAX_ATTEMPTS } = {}
) {
    validateParticipants(participants);

    const indexes = participants.map((_, i) => i);
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const receivers = shuffle(indexes, rand);
        if (isValidDraw(receivers)) {
            return receivers.map((receiver, giver) => ({
                giver: participants[giver],
                receiver: participants[receiver],
            }));
        }
    }
    throw new Error(`No valid draw found after ${maxAttempts} attempts.`);
}

function buildMessage(giver, receiver, budget) {
    return `Ciao ${giver.name}, devi fare il regalo a ${receiver.name}. Il budget e' ${budget} euro, buon Natale!`;
}

module.exports = {
    shuffle,
    validateParticipants,
    drawAssignments,
    buildMessage,
};
