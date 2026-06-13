# WeChat Mini Circuit Forge

`wechat-mini-circuit-forge` is a portrait WeChat Mini Game routing puzzle. Players rotate circuit tiles, connect the reactor to all receivers, unlock later boards, and keep progress through WeChat Cloud.

## Run

```sh
npm test
npm run build:release
npm run open:devtools
```

The release project is written to `../wechat-mini-circuit-forge-release`.

## Cloud State

The game initializes `wx.cloud`, calls `wx.login`, and uses the `playerState` cloud function to store progress by WeChat `OPENID`. The cloud function stores documents in the `game_player_state` collection.
