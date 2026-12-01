# Secret Santa

## Do we need another Secret Santa app?

YES

While organizing a secret santa for my own family, I realized how much friction it is to convince everyone to create an account _somewhere_.
Then I realized that **everybody have mobile phones**: SMSs are available even to my 82 y.o. grandmother and she knows how to use them.

This is a tiny script: it draws who gives to whom and texts each person their recipient and the budget, as a memo. No accounts, no database.

## Running it

1. get your own account on [D7](https://d7networks.com/)
2. put `SMS_NAME` and `SMS_PASSWORD` in the environment, or in a `.env` file next to `draw.js`
3. run it (Node 18+):

```sh
node draw.js <budget> '[{"name":"Ann","number":"+39333..."}, {"name":"Bob","number":"+39334..."}, ...]' [--dry-run] [--test]
```

- Participants are listed in **adjacent couples** (`[A, A's partner, B, B's partner, ...]`), at least 3 couples.
- Nobody draws themselves or their partner, and nobody swaps gifts with someone else. The draw is uniform over all the assignments that satisfy this (`assign.js`).
- The list can also come from the `SS_RECIPIENTS` variable.
- `--dry-run` prints every assignment and sends nothing. A real run only prints warnings/errors and appends the assignments to `./out.txt` (git-ignored).
- `--test` sends the SMS for real, but each one starts with "QUESTO E' UN TEST - " so you can check delivery without confusing anyone. The run is logged to `out.txt` marked as `(TEST)`.
- `npm test` runs the tests.

### Disclaimer

This project covers **exactly** my use case. You will have to localize the message in `assign.js` and maybe support a different SMS provider.
