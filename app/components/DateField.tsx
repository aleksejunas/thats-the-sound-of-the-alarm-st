import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { CalendarDays, X } from 'lucide-react-native';
import { getThemedColors } from '@/theme/colors';
import { formatDate, fromDateString, toDateString } from '../../lib/alarmDate';

interface DateFieldProps {
  date: string | undefined;
  onDateChange: (date: string | undefined) => void;
  isDarkMode: boolean;
}

/** Pick one day for the alarm to ring on, or clear it again. */
const DateField: React.FC<DateFieldProps> = ({
  date,
  onDateChange,
  isDarkMode,
}) => {
  const colors = getThemedColors(isDarkMode);

  const pickDate = () => {
    DateTimePickerAndroid.open({
      value: date ? fromDateString(date) : new Date(),
      mode: 'date',
      minimumDate: new Date(),
      onChange: (event, selected) => {
        if (event.type === 'set' && selected) {
          onDateChange(toDateString(selected));
        }
      },
    });
  };

  return (
    <View className="flex-row items-center">
      <TouchableOpacity
        onPress={pickDate}
        className="flex-1 flex-row items-center p-3 rounded-lg border-2"
        style={{
          backgroundColor: colors.button.background,
          borderColor: date ? colors.accent : colors.border,
        }}
      >
        <CalendarDays size={18} color={colors.accent} />
        <Text className="ml-2 font-medium" style={{ color: colors.button.text }}>
          {date ? `On ${formatDate(date)}` : 'Pick a date'}
        </Text>
      </TouchableOpacity>
      {date && (
        <TouchableOpacity
          onPress={() => onDateChange(undefined)}
          accessibilityLabel="Remove the date"
          className="ml-2 p-3"
        >
          <X size={18} color={colors.text.muted} />
        </TouchableOpacity>
      )}
    </View>
  );
};

export default DateField;
