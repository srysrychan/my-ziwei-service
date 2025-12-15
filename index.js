const express = require('express');
const { astro } = require('iztro');
const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

app.post('/daily', (req, res) => {
    try {
        // 1. 接收參數 (優先從 n8n 傳來的 Body 讀取，若無則用環境變數當預設值)
        // n8n 傳入格式預期: { "birthDate": "1986-09-23", "birthTimeIndex": 11, "gender": "male", "targetDate": "2025-12-15" }

        const birthDate = req.body.birthDate || process.env.BIRTH_DATE;
        // 注意：timeIndex 可能是 0，所以不能只用 || 判斷
        const birthTimeIndex = req.body.birthTimeIndex !== undefined ? parseInt(req.body.birthTimeIndex) : parseInt(process.env.BIRTH_TIME_INDEX || '11');
        const gender = req.body.gender || process.env.GENDER || 'male';

        const targetDateStr = req.body.targetDate || new Date().toISOString();
        const targetDate = new Date(targetDateStr);

        // 簡單驗證
        if (!birthDate) {
            return res.status(400).json({ error: 'Missing birthDate' });
        }

        console.log(`Calculating for: ${birthDate} ${gender}, Target: ${targetDateStr}`);

        // 2. 排盤 (使用 iztro)
        const astrolabe = astro.bySolar(birthDate, birthTimeIndex, gender, true, 'zh-TW');
        const horoscope = astrolabe.horoscope(targetDate);
        const dailyPalace = horoscope.daily;

        // 3. 數據清洗 (輸出給 AI 的精簡格式)
        const responseData = {
            targetDate: targetDateStr.split('T')[0],
            user: { birthDate, gender }, // 回傳確認算的是誰
            lunarDate: astrolabe.lunarDate.toString(),

            // 流日宮位資訊
            palace_name: dailyPalace.name,
            earthly_branch: dailyPalace.earthlyBranch,

            // 星曜
            major_stars: dailyPalace.majorStars.map((s) => `${s.name}(${s.brightness})`).join(', ') || '無主星(借對宮)',
            minor_stars: dailyPalace.minorStars.map((s) => s.name).join(', '),

            // 關鍵變化 (四化)
            mutations:
                dailyPalace.stars
                    .filter((s) => s.mutagen)
                    .map((s) => `${s.name}化${s.mutagen}`)
                    .join(', ') || '無四化',

            // 風險標記
            has_risk: dailyPalace.stars.some((s) => ['擎羊', '陀羅', '火星', '鈴星'].includes(s.name) || s.mutagen === '忌'),
        };

        res.json(responseData);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: error.message });
    }
});

app.listen(port, () => {
    console.log(`Ziwei API running on port ${port}`);
});
