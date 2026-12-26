// 鸿蒙版本页面骨架（Stage 模型 / ArkTS），与 Android 版共用 shared-data JSON。
// 需将 shared-data/*.json 复制到 entry/src/main/resources/rawfile/ 后使用。

@Entry
@Component
struct Index {
  @State nickname: string = '阿毛'
  @State greeting: string = '早上好'
  @State quote: string = '把烦恼交给风，把快乐留给自己🍃'
  @State lawTitle: string = '每日法条'
  @State lawContent: string = '纳税人未按照规定期限缴纳税款的，按日加收滞纳税款万分之五的滞纳金。'
  @State laws: Array<string> = []
  @State myths: Array<string> = []
  @State popped: number = 0

  aboutToAppear(): void {
    this.loadSharedData()
  }

  private async loadSharedData(): Promise<void> {
    try {
      const lawsRaw: string = await getContext(this).resourceManager.getRawFileContentSync('laws.json').toString()
      const mythsRaw: string = await getContext(this).resourceManager.getRawFileContentSync('myths.json').toString()
      this.laws = JSON.parse(lawsRaw) as Array<string>
      this.myths = JSON.parse(mythsRaw) as Array<string>
    } catch (err) {
      // 资源尚未同步时保持内置默认文案
    }
  }

  build() {
    Column() {
      Text('首页')
        .fontSize(24)
        .fontWeight(FontWeight.Bold)
        .fontColor('#334C5A')
        .margin({ top: 16, bottom: 12 })

      // 问候卡片
      Column() {
        Text(`${this.greeting}🌅，${this.nickname}👋`)
          .fontSize(26)
          .fontWeight(FontWeight.Bold)
          .fontColor('#2FA8CE')
        Text(`「${this.quote}」`).fontSize(13).fontColor('#6E8A99').margin({ top: 8 })
      }
      .padding(18)
      .borderRadius(22)
      .backgroundColor('#A6FFFFFF')
      .width('92%')

      // 每日法条
      Column() {
        Text(`📜 ${this.lawTitle}`).fontSize(16).fontWeight(FontWeight.Bold)
        Text(this.lawContent).fontSize(13).lineHeight(21).margin({ top: 8 })
      }
      .padding(18)
      .borderRadius(22)
      .backgroundColor('#C7FFFFFF')
      .width('92%')
      .margin({ top: 14 })

      // 功能入口（与 Android 版一致）
      Row({ space: 10 }) {
        this.featureTile('📝', '待办')
        this.featureTile('💰', '记账')
        this.featureTile('🏃', '运动')
        this.featureTile('🫧', '戳破谎言')
      }
      .width('92%')
      .justifyContent(FlexAlign.SpaceBetween)
      .margin({ top: 16 })

      Text(`已戳破谎言 ${this.popped} / 20`)
        .fontSize(12)
        .fontColor('#6E8A99')
        .margin({ top: 20 })
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#DDF2FC')
  }

  @Builder
  featureTile(emoji: string, label: string) {
    Column() {
      Text(emoji).fontSize(24)
      Text(label).fontSize(12).fontColor('#334C5A').margin({ top: 4 })
    }
    .padding(12)
    .borderRadius(18)
    .backgroundColor('#B8FFFFFF')
  }
}
