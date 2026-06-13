# WeChat Mini Circuit Forge

`wechat-mini-circuit-forge` is a portrait WeChat Mini Game routing puzzle. Players rotate circuit tiles, connect the reactor to all receivers, unlock later boards, and keep progress through WeChat Cloud.

## Run

```sh
npm test
npm run build:release
npm run open:devtools
```

The release project is written to `../wechat-mini-circuit-forge-release`.

## WeChat Login And Cloud Save

- Replace `touristappid` in `project.config.json` with your real WeChat Mini Game AppID. The tourist AppID can only run local/offline mode.
- Enable WeChat Cloud in DevTools, create a cloud environment, and set that environment ID in `js/cloud-config.js`.
- Upload and deploy `cloudfunctions/playerState`, with `wx-server-sdk` installed in the cloud function.
- Create the `game_player_state` database collection. The recommended permission is creator-only read/write.
- The top-right `微信登录/离线存档` button calls `wx.getUserProfile` from a user tap. The cloud function uses `getWXContext().OPENID` to isolate player saves, and stores only a digest of the `wx.login` code.
- If AppID, env ID, or the cloud function is missing, the UI shows offline save mode and progress stays on the device.

## Verify

```sh
npm test
npm run doctor
npm run verify:release
npm run qa:report
unzip -t ../wechat-mini-circuit-forge-release.zip
unzip -t ../wechat-mini-circuit-forge.zip
```

See `QA.md` for the generated validation record.
