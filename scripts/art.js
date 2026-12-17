const { chromium } = require('playwright')
const fs = require('node:fs')

async function build() {
  const browser = await chromium.launch({channel:'chromium'})
  try {
    const page = await browser.newPage()
    fs.mkdirSync('extension/icons',{recursive:true})
    fs.mkdirSync('store',{recursive:true})
    for (const size of [16,24,32,48,128,440]) {
      const url = await page.evaluate(size => {
        const promo = size === 440
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = promo ? 280 : size
        const ctx = canvas.getContext('2d',{alpha:!promo})
        function pill(x,y,w,h,r,color) {
          ctx.fillStyle = color
          ctx.beginPath()
          ctx.roundRect(x,y,w,h,r)
          ctx.fill()
        }
        if (promo) {
          const bg = ctx.createLinearGradient(0,0,440,280)
          bg.addColorStop(0,'#111633')
          bg.addColorStop(1,'#31235b')
          pill(0,0,440,280,0,bg)
          for (let i=0;i<5;i++) {
            const y = 24+i*22
            const w = [125,85,157,106,67][i]
            pill(-8,y,w,9,5,'#ac9dff33')
            pill(440-w,y,w+10,9,5,'#ff89b73d')
          }
          ctx.textAlign = 'center'
          ctx.fillStyle = 'white'
          ctx.font = 'bold 38px Microsoft YaHei'
          ctx.fillText('弹幕工程师',220,190)
          ctx.font = '18px Microsoft YaHei'
          ctx.fillStyle = '#ebe5ff'
          ctx.fillText('多人弹幕报时，按回车跳过疑似广告',220,230)
          ctx.translate(166,24)
        }
        const width = promo ? 108 : size===128 ? 96 : size
        if (!promo) ctx.translate((size-width)/2,(size-width)/2)
        ctx.scale(width/96,width/96)
        const gradient = ctx.createLinearGradient(12,0,70,96)
        gradient.addColorStop(0,'#ff588c')
        gradient.addColorStop(1,'#cb2169')
        pill(0,3,96,79,23,gradient)
        ctx.fillStyle = gradient
        ctx.fill(new Path2D('M20 75 L20 91 Q20 97 26 93 L49 78 Z'))
        ctx.fillStyle = 'white'
        for(const x of [19,47]){
          ctx.save()
          ctx.translate(x,42)
          ctx.fill(new Path2D('M0 -17 Q0 -24 6 -20 L29 -4 Q34 0 29 4 L6 20 Q0 24 0 17 Z'))
          ctx.restore()
        }
        return canvas.toDataURL()
      },size)
      if (size===440) {
        await page.setViewportSize({width:440,height:280})
        await page.setContent(`<body style="margin:0"><img src="${url}"></body>`)
        await page.screenshot({path:'store/promo.png'})
      } else {
        fs.writeFileSync(`extension/icons/${size}.png`,Buffer.from(url.split(',')[1],'base64'))
      }
    }
  } finally { await browser.close() }
}
build()
