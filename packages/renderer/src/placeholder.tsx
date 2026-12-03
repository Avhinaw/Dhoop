import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';

/** Visible stand-in for anything that can't be rendered. */
export function ErrorPlaceholder({ message }: { message: string }): ReactElement {
  return (
    <View style={styles.box}>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderColor: '#dc2626',
    borderStyle: 'dashed',
    backgroundColor: '#fef2f2',
    padding: 8,
    borderRadius: 4,
  },
  text: { color: '#b91c1c', fontSize: 12 },
});
