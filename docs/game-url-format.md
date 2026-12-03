# Game URL format

A Carcassonne Lab replay link carries the ordered tile stack, a sequence of recorded moves, and the position to show when opened. Another app can decode and replay the game using the fragment alone. This guide specifies format version `0`.

## URL layout

```text
https://www.carcassonnelab.com/#/0/6.1/wyH/12b12120?players=Rowan,Sage&colors=red,blue
                                 │ │   │   │        └───────────── optional player metadata
                                 │ │   │   └────────────────────── game string
                                 │ │   └────────────────────────── stack string
                                 │ └────────────────────────────── replay cursor and discard positions
                                 └──────────────────────────────── format version

General form
  #/<version>/<cursor>[.<discard>...]/<stack>/<moves>[?<query>]
```

Read the part after `#`. Split it at the first `?`, then split the path on slashes after removing its leading slash. Writers emit the four path fields in order. With zero moves, the final field is empty and the URL ends that path with a slash, as in `#/0/0/O/`. Readers can treat an omitted final field as empty.

| Field | Version 0 meaning |
| --- | --- |
| `version` | Literal `0`, independent of the application release version. |
| `cursor[.discard…]` | A decimal replay cursor followed by zero or more decimal discard indices. |
| `stack` | The original ordered stack, including the starting tile, discarded tiles, and any still-undrawn tiles included in the record. |
| `moves` | One four-character record per placed tile after the starting tile. |

Use standard URL query decoding for the optional parameters inside the fragment. `players` and `colors` are comma-separated lists in seating order, starting with the first player to move. Use commas only as list separators. For example, `players=Rowan%20Lee,Sage` gives the names `Rowan Lee` and `Sage`. Lab defaults to two players named Pepe and Paco when fewer than two names are provided. With two or more names, missing colors are assigned from the unused colors in this order: red, blue, green, yellow, black, and then red as a fallback. Other parameters can carry app-specific metadata, such as move ratings in `r`. [Move rating codec](../frontend/src/model/MoveRatingCodec.ts)

A color can include an outfit suffix after a dot. For example, `colors=red.white,blue` gives the red player a white shirt and shorts and leaves the blue player in their base color. Use the base colors for turn indicators, scoring graphics, and choosing unused colors. The supported outfit codes are `white` for White and `es` for Spain. For example, `yellow.es` gives the yellow player a red shirt with navy shorts. A reader can display the base color when it encounters an outfit code it does not support.

## Stack string

The stack is a list of tile **types** in draw order. Type `15` comes first and represents the starting tile at board coordinates `(0, 0)`, in its unrotated orientation. The remaining entries describe the order in which tiles are drawn, including tiles the player must discard. A short replay can carry a subset of the 72 tiles. When a variation changes a draw, its stack records the new draw order. The [tile catalog](#tile-catalog) gives each type's maximum count and its feature layout.

### Encode a stack

1. Subtract 1 from each type ID, so the range `1–24` becomes `0–23`.
2. Treat the result as a single base-24 integer, with the first tile as the most significant digit.
3. Write that integer in base 64 using the alphabet below and one character per digit. Use the shortest representation. Use arbitrary-precision integer arithmetic for a full stack.

```text
ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_
```

For example, `[15, 16]` gives digits `[14, 15]`, so the number is `14 × 24 + 15 = 351`. In base 64 that is `5 × 64 + 31`. The characters at indices 5 and 31 are `F` and `f`, so the stack string is **`Ff`**.

### Decode a stack

Read each character as a base-64 digit. Convert the resulting integer back to base 24 and add 1 to each digit. This encodes a number directly, so no byte padding or Base64 byte-decoding step is needed.

```text
encode_stack(types):
    n = 0
    for type in types:
        n = n * 24 + (type - 1)
    result = ""
    repeat:
        result = stack_alphabet[n mod 64] + result
        n = n div 64
    until n == 0
    return result

decode_stack(text):
    n = 0
    for char in text:
        n = n * 64 + index_of(char in stack_alphabet)
    types = []
    while n > 0:
        prepend (n mod 24) + 1 to types
        n = n div 24
    return types
```

The valid leading type `15` gives a nonzero first digit. Like any integer representation, the format loses leading zero digits, so an arbitrary stack beginning with type `1` cannot round-trip. Type `1` works elsewhere, including as the last tile. The string `A` decodes to an empty list and therefore cannot start a replay.

A tile's physical ID is reconstructed if needed. Lab assigns the lowest still-unused ID for that type, walking the decoded stack from left to right. For example, the first three copies of type `15` get IDs `36`, `37`, and `38`. ID `36` is the starting tile. Use the catalog limits to reject excess copies.

| Ordered types | Stack string |
| --- | --- |
| `[15]` | `O` (capital letter O) |
| `[15, 16]` | `Ff` |
| `[15, 1, 1]` | `B-A` |
| `[15, 11, 22, 16]` | `wyH` |
| `[15, 16, 17, 12, 4, 20, 11, 6, 17]` | `XeOK8kI` |

For a full-deck test vector, take tile ID `36` first, then the other IDs in ascending order. Map each ID to its type before encoding. The result is `ogDY2OAPsufbypA0qgutD0Pq4MGm_oAj6bwB1oDP1y-X1dLfCGy3Sen`.

## Game string

Join the move records in turn order, with no separators. Each move uses exactly four characters.

| Character | Value |
| --- | --- |
| 1 | Absolute column, encoded as an index into the movement alphabet. Columns increase east. |
| 2 | Absolute row, encoded as an index into the movement alphabet. Rows increase south. |
| 3 | Rotation plus the column and row sign flags, encoded as an index into the movement alphabet. |
| 4 | One decimal digit. `0` means skip the meeple. `1–9` select a feature by its tile-local number. The feature must exist on that tile. |

The movement alphabet is case-sensitive. Indices begin at 0, so the character `1` encodes numeric zero in the first three fields. The fourth field uses ordinary decimal, so its character `1` means feature number 1.

```text
123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz
```

Coordinates range from `-57` to `57` on each axis. Rotations `0`, `1`, `2`, and `3` mean 0°, 90°, 180°, and 270° clockwise. Add `16` to the rotation index for a negative column and `32` for a negative row.

```text
encode_move(col, row, rotation, meeple):
    a = movement_alphabet
    flags = rotation
    if col < 0: flags = flags + 16
    if row < 0: flags = flags + 32
    return a[abs(col)] + a[abs(row)] + a[flags] + decimal_digit(meeple)

decode_move(text):
    col = index_of(text[0] in movement_alphabet)
    row = index_of(text[1] in movement_alphabet)
    flags = index_of(text[2] in movement_alphabet)
    if (flags & 16) != 0: col = -col
    if (flags & 32) != 0: row = -row
    rotation = flags mod 16
    meeple = value_of_decimal_digit(text[3])
    return (col, row, rotation, meeple)
```

For example, column `-3`, row `2`, rotation `3`, and feature `4` give **`43L4`**. The coordinate magnitudes use indices 3 and 2. The rotation and signs give index `3 + 16 = 19`, which is `L`.

| Column | Row | Rotation | Meeple | Encoded move |
| ---: | ---: | ---: | ---: | --- |
| -3 | 2 | 3 | 4 | `43L4` |
| -1 | -2 | 2 | 3 | `23s3` |
| 0 | -1 | 2 | 1 | `12b1` |
| 1 | 0 | 1 | 0 | `2120` |

The last two rows joined together give `12b12120`. Tile type comes from the stack, and player identity comes from alternating turns in seating order. A meeple number is the digit in a feature label such as `C1` (city 1) or `R1` (road 1). Rotate the tile's layout when placing it and keep the feature labels attached to their cells.

For a format reader, validate the digit alphabets, the four-character record length, rotations `0–3`, and the available tile counts. Require a nonempty stack that starts with type `15`. For a replay player, also validate placements against the board and verify that each nonzero meeple number selects a legal feature on the tile just placed.

## Replay cursor and discards

Each move has three replay steps. The cursor counts how many steps have been applied, so cursor `0` shows the starting tile. An oversized cursor is clamped to `3 × number_of_moves`.

| Cursor for zero-based move index `i` | Board state |
| --- | --- |
| `3i` | Before placing the tile for move `i`, with any discards at this boundary already applied. |
| `3i + 1` | The tile is placed. The meeple decision is pending. |
| `3i + 2` | The meeple decision is applied. Scoring for this move is pending. |
| `3i + 3` | Score the move and advance to the next player. This is the next move boundary. |

Each suffix after the cursor is the number of completed moves **before** a discard. At boundary `i`, remove one tile from the front of the remaining stack for each discard index equal to `i`. This leaves the same player to move and consumes no replay steps. Lab permits a discard only when the drawn tile has no legal placement in any rotation. Discard indices must be nondecreasing and between `0` and the number of encoded moves, inclusive. A repeated index means consecutive discards. The last boundary can contain discards even when there is no next move.

```text
initialize board with the starting tile at (0, 0), rotation 0
remove the starting tile from the stack
active_player = first player
target = min(cursor, 3 * number_of_moves)

for step in 0 through target - 1:
    i = step div 3
    if step mod 3 == 0:
        apply all discards at boundary i
        draw the next tile and place it using move[i]
    else if step mod 3 == 1:
        apply the meeple decision in move[i]
    else:
        score the move and advance the player

if target mod 3 == 0:
    apply all discards at boundary target div 3
```

Consume each discard once. Lab applies endgame scoring when the stack runs out at a scoring step or on a discard. [Replay engine](../frontend/src/model/GameReplay.ts) · [Game state and scoring](../frontend/src/model/Game.ts)

### Complete example

[Open the two-move replay](https://www.carcassonnelab.com/#/0/6.1/wyH/12b12120?players=Rowan,Sage&colors=red,blue).

1. The stack decodes to `[15, 11, 22, 16]`. Place type `15` at `(0, 0)`.
2. Rowan draws type `11`. The first move, `12b1`, puts it north at `(0, -1)`, rotates it 180°, and places a meeple on city feature 1. This closes the city and earns 4 points when scored.
3. At boundary `1`, Sage draws and discards type `22`. Its four city edges have no match anywhere on the board after that city closes.
4. Sage draws type `16`. The second move, `2120`, puts it east at `(1, 0)`, rotates it 90° clockwise, and skips the meeple. The stack is now empty.

The `6.1` field opens after two fully applied moves. The final board has tiles of types `15`, `11`, and `16`, and the scores are **Rowan 4, Sage 0**. Change only `6.1` to `3.1` to see the state after the discard and before the second placement.

## Tile catalog

These are the 24 tile types in version 0. The physical ID interval is inclusive and gives the count. The edge order is north, east, south, west. The shield value is 1 when the tile carries a city shield. Each feature layout has five rows separated by `/`, written from north to south. Split each row into five two-character cells from west to east.

- The letters `C`, `F`, `R`, and `M` are city, field, road, and monastery. Cells with a shared feature label represent one local feature.
- `X0` marks a junction with no claimable feature at that cell. For connections, Lab ignores the four corner cells and joins corresponding feature cells along shared edges.
- For placement, read the kind at the center of each rotated edge. Match every adjacent tile's opposing edge. On a clockwise quarter turn, a cell at zero-based `(row, col)` goes to `(col, 4 - row)`.

```text
Type IDs   Edges Shield Feature layout
1    1     CCRC  0      C2C2C2C2C2/C2C2C2C2C2/C2C2C2C2C2/C2C2R1C2C2/C2F3R1F4C2
2    2-3   CCRC  1      C2C2C2C2C2/C2C2C2C2C2/C2C2C2C2C2/C2C2R1C2C2/C2F3R1F4C2
3    4-6   CFFC  0      C1C1C1C1C1/C1C1C1C1F2/C1C1C1F2F2/C1C1F2F2F2/C1F2F2F2F2
4    7-8   CFFC  1      C1C1C1C1C1/C1C1C1C1F2/C1C1C1F2F2/C1C1F2F2F2/C1F2F2F2F2
5    9-11  CRRC  0      C2C2C2C2C2/C2C2C2C2F3/C2C2C2F3R1/C2C2F3R1F4/C2F3R1F4F4
6    12-13 CRRC  1      C2C2C2C2C2/C2C2C2C2F3/C2C2C2F3R1/C2C2F3R1F4/C2F3R1F4F4
7    14    FCFC  0      C1F2F2F2C1/C1C1C1C1C1/C1C1C1C1C1/C1C1C1C1C1/C1F3F3F3C1
8    15-16 FCFC  1      C1F2F2F2C1/C1C1C1C1C1/C1C1C1C1C1/C1C1C1C1C1/C1F3F3F3C1
9    17-18 CFFC  0      C1C1C1C1C1/C2F3F3F3F3/C2F3F3F3F3/C2F3F3F3F3/C2F3F3F3F3
10   19-21 CFCF  0      C1C1C1C1C1/F3F3F3F3F3/F3F3F3F3F3/F3F3F3F3F3/C2C2C2C2C2
11   22-26 CFFF  0      C1C1C1C1C1/F2F2F2F2F2/F2F2F2F2F2/F2F2F2F2F2/F2F2F2F2F2
12   27-29 CFRR  0      C2C2C2C2C2/F3F3F3F3F3/R1R1R1F3F3/F4F4R1F3F3/F4F4R1F3F3
13   30-32 CRRF  0      C2C2C2C2C2/F3F3F3F3F3/F3F3R1R1R1/F3F3R1F4F4/F3F3R1F4F4
14   33-35 CRRR  0      C4C4C4C4C4/F5F5F5F5F5/R1R1X0R2R2/F6F6R3F7F7/F6F6R3F7F7
15   36-39 CRFR  0      C2C2C2C2C2/F3F3F3F3F3/R1R1R1R1R1/F4F4F4F4F4/F4F4F4F4F4
16   40-47 RFRF  0      F3F3R1F4F4/F3F3R1F4F4/F3F3R1F4F4/F3F3R1F4F4/F3F3R1F4F4
17   48-56 FFRR  0      F2F2F2F2F2/F2F2F2F2F2/R1R1R1F2F2/F3F3R1F2F2/F3F3R1F2F2
18   57-60 FRRR  0      F4F4F4F4F4/F4F4F4F4F4/R1R1X0R2R2/F5F5R3F6F6/F5F5R3F6F6
19   61    RRRR  0      F5F5R4F6F6/F5F5R4F6F6/R1R1X0R2R2/F8F8R3F7F7/F8F8R3F7F7
20   62-65 FFFF  0      F2F2F2F2F2/F2F2F2F2F2/F2F2M1F2F2/F2F2F2F2F2/F2F2F2F2F2
21   66-67 FFRF  0      F3F3F3F3F3/F3F3F3F3F3/F3F3M1F3F3/F3F3R2F3F3/F3F3R2F3F3
22   68    CCCC  1      C1C1C1C1C1/C1C1C1C1C1/C1C1C1C1C1/C1C1C1C1C1/C1C1C1C1C1
23   69-71 CCFC  0      C1C1C1C1C1/C1C1C1C1C1/C1C1C1C1C1/C1C1F2C1C1/C1F2F2F2C1
24   72    CCFC  1      C1C1C1C1C1/C1C1C1C1C1/C1C1C1C1C1/C1C1F2C1C1/C1F2F2F2C1
```

For an implementation reference, see the [tile catalog source](../frontend/src/model/Tile/TileFactory.ts), [feature connections](../frontend/src/model/Feature/FeatureManager.ts), and [URL codec](../frontend/src/model/GameCodec.ts).
