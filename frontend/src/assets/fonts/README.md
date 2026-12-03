# Bundled web fonts

The application hosts its fonts locally so that the interface remains complete
without a connection to Google Fonts.

## Text fonts

- DM Sans: variable weight 400–700, Latin and Latin Extended.
- Manrope: variable weight 600–800, Cyrillic Extended, Cyrillic, Greek,
  Vietnamese, Latin Extended, and Latin.

The files are the WOFF2 subsets served by Google Fonts for:

```text
https://fonts.googleapis.com/css2?family=DM+Sans:wght@400..700&family=Manrope:wght@600..800&display=swap
```

## Material Symbols

`material-symbols-outlined.woff2` is a weight-400 subset containing these icon
ligatures:

```text
arrow_back
arrow_forward
bookmark_add
check
chevron_right
close
dark_mode
dataset
delete
emoji_events
first_page
flag
info
last_page
light_mode
menu
navigate_before
navigate_next
open_in_browser
open_in_new
pending
person_pin_circle
play_arrow
schedule
search
settings
social_leaderboard
stacks
trophy
tune
volume_off
volume_up
```

When adding or removing an icon, regenerate the WOFF2 file with the alphabetized
list in the Google Fonts `icon_names` parameter and update this list.

Full third-party notices are available at
`frontend/public/licenses/THIRD_PARTY_NOTICES.txt`.
