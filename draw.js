const from = escape("BabboNatale");
const USN = process.env.SMS_NAME;
const PWD = process.env.SMS_PASSWORD;
const url = `https://http-api.d7networks.com/send?username=${USN}&password=${PWD}`;
const config = `&dlr-method=POST&dlr-url=https://4ba60af1.ngrok.io/receive&dlr=yes&dlr-level=3`;

// a shameless copy/paste from https://www.npmjs.com/package/shufflr
const { default: axios } = require("axios");

function shuffle(list, seed) {
    var shuffleItem,
        i = 0,
        j = 0,
        shuffledList;

    if (!Array.isArray(list)) {
        return [];
    }

    shuffledList = Array.from(list);

    if (shuffledList.length <= 2) {
        return shuffledList;
    }

    seed = seed || 10000;

    for (i = 0; i < shuffledList.length - 2; i++) {
        j = (Math.round(Math.random() * seed) + i) % shuffledList.length;

        shuffleItem = shuffledList[i];
        shuffledList[i] = shuffledList[j];
        shuffledList[j] = shuffleItem;
    }

    return shuffledList;
}

const amount = parseInt(process.argv[2], 10);
if (!amount) {
    console.error("Usage: node split-array.js 50 '[1,2,3,4]'");
    process.exit(1);
}
const participants = process.argv[3] || process.env.SS_RECIPIENTS;
if (!participants) {
    console.error("Usage: node split-array.js 50 '[1,2,3,4]'");
    process.exit(1);
}

let arr;
try {
    arr = JSON.parse(participants);
} catch (e) {
    console.error("Second argument must be a valid JSON array.", e);
    process.exit(1);
}

if (!Array.isArray(arr)) {
    console.error("First argument must be a JSON array.");
    process.exit(1);
}

let couples = [];
for (let i = 0; i < arr.length; i += 2) {
    couples.push([arr[i], arr[i + 1]]);
}
couples = shuffle(couples, Date.now());

const evenIndexArray = [];
const oddIndexArray = [];

couples.forEach((couple) => {
    evenIndexArray.push(couple[0]);
    oddIndexArray.push(couple[1]);
});

// swap even indexes to improve randomness
for (let i = 0; i < arr.length; i++) {
    if (i % 2 === 0) {
        const temp = evenIndexArray[i];
        if (!temp) continue;
        evenIndexArray[i] = oddIndexArray[i];
        oddIndexArray[i] = temp;
    }
}

/**
 * Create random matches between recipients, generating the message for the number.
 *
 * @param {Array<{name: string, number: string}>} recipients
 * @param {number} budget
 * @returns {Array<{message: string, number: string}>}
 */
function match(recipients, budget) {
    const result = [];
    const shuffledArray = shuffle(recipients, Date.now());
    for (let i = 0; i < shuffledArray.length; i += 1) {
        const current = shuffledArray[i];
        const next = shuffledArray[i + 1] || shuffledArray[0];

        const message = `Ciao ${current.name}, devi fare il regalo a ${next.name}. Il budget e' ${budget} euro, buon Natale!`;
        result.push({ message, number: current.number });
    }
    return result;
}

const matchEven = match(evenIndexArray, amount);
const matchOdd = match(oddIndexArray, amount);

const recipients = matchEven.concat(matchOdd);

const promises = recipients.map((element) => {
    const content = encodeURI(element.message);
    const number = encodeURI(element.number);
    const meta = `&from=${from}&content=${content}&to=${number}`;

    console.log(`sending to ${element.number} for '${element.message}'`);

    return fetch(`${url}${config}${meta}`, { method: "POST" }).then((_) =>
        _.json()
    );
});

Promise.all(promises)
    .then((results) => console.log(results.map((r) => r)))
    .catch((e) => console.error(e));
