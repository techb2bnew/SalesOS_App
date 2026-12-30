import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { errorMessage } from '../api/client';
import {
  listIndustries,
  locatePlace,
  scanLeads,
  suggestPlaces,
  type PlaceSuggestion,
} from '../api/leads';
import { KeyboardScreen } from '../components/KeyboardScreen';
import { AppText, Button, Card, Chip, Field, Section } from '../components/ui';
import { BottomBar } from '../components/BottomBar';
import type { RootStackParamList } from '../navigation/types';
import { useDebounced } from '../opportunities/hooks';
import { colors } from '../theme';
import { showMessage } from '../components/ConfirmDialog';

type Props = NativeStackScreenProps<RootStackParamList, 'Scan'>;

const RADII_KM = [2, 5, 10, 25];

export function ScanScreen({ navigation }: Props) {
  const client = useQueryClient();
  const [business, setBusiness] = useState('');
  const [city, setCity] = useState('');
  // Set by a suggestion, and dropped as soon as the text is edited.
  const [picked, setPicked] = useState<PlaceSuggestion | null>(null);
  const [radius, setRadius] = useState(5);
  const [wholeCity, setWholeCity] = useState(false);

  const industries = useQuery({
    queryKey: ['industries'],
    queryFn: listIndustries,
    staleTime: Infinity,
  });
  const typed = useDebounced(city.trim(), 400);
  const suggestions = useQuery({
    queryKey: ['places', typed],
    queryFn: () => suggestPlaces(typed),
    enabled: typed.length >= 3 && !picked,
  });

  const scroll = useRef<ScrollViewInstance>(null);

  const scan = useMutation({
    mutationFn: async () => {
      const input = {
        business_type: business.trim(),
        city: city.trim(),
        radius: radius * 1000,
        deep_scan: wholeCity,
      };
      const point =
        picked && !wholeCity ? await locatePlace(picked.place_id) : null;
      return scanLeads(
        point?.lat != null && point.lng != null
          ? { ...input, lat: point.lat, lng: point.lng }
          : input,
      );
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['finder-leads'] }),
    onError: e => showMessage('The search failed', errorMessage(e)),
  });

  return (
    <KeyboardScreen fixedInput>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Section title="What kind of business?">
          <Field
            testID="scan-business"
            accessibilityLabel="Business type"
            value={business}
            onChangeText={setBusiness}
            placeholder="Dentists, gyms, hotels"
          />
          <View style={styles.wrap}>
            {industries.data?.map(name => (
              <Chip
                key={name}
                label={name}
                selected={business === name}
                onPress={() => setBusiness(name)}
              />
            ))}
          </View>
        </Section>

        {scan.data ? (
          <View
            onLayout={event =>
              scroll.current?.scrollTo({ y: event.nativeEvent.layout.y })
            }
          >
            <Section title={`Found ${scan.data.length}`}>
              {scan.data.length ? (
                <>
                  <AppText variant="muted">
                    They are being checked and saved now. The full list can take
                    a few minutes.
                  </AppText>
                  <Button
                    secondary
                    label="Go to the saved leads"
                    onPress={() => {
                      client.invalidateQueries({ queryKey: ['finder-leads'] });
                      navigation.goBack();
                    }}
                  />
                  {scan.data.slice(0, 20).map(lead => (
                    <Card key={lead._id}>
                      <AppText>{lead.name}</AppText>
                      <AppText variant="muted">{lead.address}</AppText>
                    </Card>
                  ))}
                </>
              ) : (
                <AppText variant="muted">
                  Try a wider area or another kind of business.
                </AppText>
              )}
            </Section>
          </View>
        ) : null}
      </ScrollView>
      <BottomBar>
        <Section title="Where?">
          <Field
            testID="scan-city"
            accessibilityLabel="City or area"
            value={city}
            onChangeText={text => {
              setCity(text);
              setPicked(null);
            }}
            placeholder="City or area"
            autoCorrect={false}
          />
          {!picked && typed.length >= 3 && suggestions.data?.length ? (
            <ScrollView
              style={styles.places}
              contentContainerStyle={styles.placeList}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
            >
              {suggestions.data.map(place => (
                <Pressable
                  key={place.place_id}
                  accessibilityRole="button"
                  style={styles.place}
                  onPress={() => {
                    setPicked(place);
                    setCity(place.description);
                  }}
                >
                  <AppText>{place.description}</AppText>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          <View style={styles.row}>
            <AppText style={styles.grow}>Search the whole city</AppText>
            <Switch
              accessibilityLabel="Search the whole city"
              value={wholeCity}
              onValueChange={setWholeCity}
              trackColor={{ true: colors.primary }}
            />
          </View>
          {wholeCity ? null : (
            <View style={styles.wrap}>
              {RADII_KM.map(km => (
                <Chip
                  key={km}
                  label={`${km} km`}
                  selected={radius === km}
                  onPress={() => setRadius(km)}
                />
              ))}
            </View>
          )}
        </Section>
        <AppText variant="muted" style={styles.hint}>
          {scan.isPending
            ? 'Searching Google Maps. This can take up to three minutes.'
            : 'Each search uses paid Google Maps lookups.'}
        </AppText>
        <Button
          testID="scan-start"
          label="Search"
          loading={scan.isPending}
          disabled={!business.trim() || !city.trim()}
          onPress={() => scan.mutate()}
        />
      </BottomBar>
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingTop: 8, gap: 16 },
  hint: { textAlign: 'center', marginVertical: 8 },
  places: { maxHeight: 148 },
  placeList: { gap: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  place: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: colors.raised,
  },
});
