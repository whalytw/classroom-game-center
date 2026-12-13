數學實驗室 音效
- 來源：Kenney（kenney.nl）Interface Sounds、Digital Audio、Impact Sounds、Music Jingles，皆為 CC0（見 LICENSE-Kenney.txt）
- sfx.wav：挑選後重新取樣成 22050 Hz 單聲道、裁掉尾端靜音、音量統一，串成一個檔；sfx.json 記每段的起點與長度（秒）
- audio.js 優先播放這些音檔；載入失敗或還沒載好時，改用程式即時合成的音效
