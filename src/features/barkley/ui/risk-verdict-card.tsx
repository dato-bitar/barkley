import Ionicons from '@expo/vector-icons/Ionicons'
import { Card } from 'heroui-native/card'
import { Text, View } from 'react-native'

import type { RiskReport } from '@/features/barkley/data-access/barkley-api'
import { RISK_STYLE } from '@/features/barkley/ui/risk-style'

export function RiskVerdictCard({ report }: { report: RiskReport }) {
  const style = RISK_STYLE[report.risk]
  const redFlags = report.signals.filter((s) => s.status === 'bad').length
  const warnings = report.signals.filter((s) => s.status === 'warn').length

  return (
    <Card className="gap-3 p-4" style={{ borderColor: style.color, borderWidth: 2 }}>
      <Card.Body className="gap-3">
        <View className="flex-row items-center gap-3">
          <Ionicons color={style.color} name={style.icon} size={40} />
          <View className="flex-1">
            <Text className="text-2xl font-bold" style={{ color: style.color }}>
              {style.label}
            </Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">
              Score {report.score}/100 · {redFlags} red flags · {warnings} warnings
            </Text>
          </View>
        </View>
        <Text className="text-base leading-6 text-neutral-800 dark:text-neutral-100">{report.summary}</Text>
      </Card.Body>
    </Card>
  )
}
