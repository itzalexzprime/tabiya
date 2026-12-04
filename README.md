# Tabiya

A chess engine written from scratch in plain JavaScript, with a board to play it in the browser.

**Play it: https://itzalexzprime.github.io/tabiya/**

## Features

- Full rules, including castling, en passant, underpromotion and every kind of draw
- Iterative-deepening alpha-beta search with a transposition table, quiescence search and pruning
- An opening book with about 50 opening lines and 18 traps you can study and play out
- Four strength levels, hints, undo and an evaluation bar
- Original SVG pieces, no libraries

## Strength

About **2610** (95% range roughly 2540 to 2680) on the **Strong** setting.

Measured over 120 games (51 wins, 17 draws, 52 losses) against Stockfish 19 limited with
`UCI_LimitStrength` to ratings between 1900 and 2950. Tabiya used its Strong setting
(up to 2 s per move), Stockfish had 1 s per move, and six games ran at once.

This is a rating on Stockfish's limited-strength scale, under these conditions. It is not
a FIDE, chess.com or Lichess rating. Other strength settings were not measured.

## Run it locally

```
node --test "test/*.test.js"
node build.js
```

Then open `chess.html`.

## Layout

| Path | What is there |
|---|---|
| `src/engine` | Board and move rules, notation, evaluation, search, opening book |
| `src/ui` | Board, pieces, game flow, background worker |
| `test` | Move-generation counts, tactics and book checks |
