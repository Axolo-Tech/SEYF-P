# Third-party notices

SEYF's own code is licensed under the MIT License ([LICENSE](LICENSE)). This file lists material in
this repository that is **not** covered by that license, or that keeps its own notice.

## Fonts (`src/app/fonts/`)

Latin subsets of three fonts, served with `next/font/local`. Each is licensed under the SIL Open
Font License, Version 1.1; the full license text with its copyright line sits next to the font file.

| File | Font | Copyright | License text |
|---|---|---|---|
| `Manrope-latin.woff2` | Manrope | Copyright 2018 The Manrope Project Authors | [`OFL-Manrope.txt`](src/app/fonts/OFL-Manrope.txt) |
| `SpaceGrotesk-latin.woff2` | Space Grotesk | Copyright 2020 The Space Grotesk Project Authors | [`OFL-SpaceGrotesk.txt`](src/app/fonts/OFL-SpaceGrotesk.txt) |
| `Anton-latin.woff2` | Anton | Copyright 2020 The Anton Project Authors | [`OFL-Anton.txt`](src/app/fonts/OFL-Anton.txt) |

## Supabase agent skills (`.agents/skills/`)

The `supabase` and `supabase-postgres-best-practices` skills come from
[supabase/agent-skills](https://github.com/supabase/agent-skills), pinned in `skills-lock.json`,
under this license:

```
MIT License

Copyright (c) 2026 Supabase

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Brand and partner assets

Not licensed under MIT. All rights reserved by their owners.

- **SEYF brand** (Seyfert Labs): the SEYF name, logos and icons in `public/brand/` and
  `seyf-brand-kit/`, and the landing images and videos in `public/landing/`.
- **Partner logos** in `public/partners/` (Stellar, DeFindex, Etherfuse, Pollar): trademarks of
  their owners, shown only to identify the services SEYF integrates.

## Dependencies

npm packages (`package.json`) and Rust crates (`soroban/`) are not vendored in this repository.
Each one is distributed under its own license.
