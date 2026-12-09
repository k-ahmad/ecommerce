import React, { useCallback } from 'react';
import { FlatList, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useWishlist } from '@/context/WishlistContext';
import { ProductCard } from '@/components/ProductCard';
import { Button, Empty } from '@/components/ui';
import { colors } from '@/constants/theme';

export default function Wishlist() {
  const { user } = useAuth();
  const wish = useWishlist();
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      wish.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]),
  );

  if (!user) {
    return (
      <Empty
        icon="heart-outline"
        title="Login karein"
        text="Wishlist dekhne ke liye pehle login karein."
        action={<Button title="Login" onPress={() => router.push('/login')} style={{ marginTop: 14, alignSelf: 'stretch' }} />}
      />
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      data={wish.products}
      keyExtractor={(p) => p.id}
      numColumns={2}
      columnWrapperStyle={{ gap: 12 }}
      contentContainerStyle={{ gap: 12, padding: 16, flexGrow: 1 }}
      renderItem={({ item }) => (
        <View style={{ flex: 1 }}>
          <ProductCard product={item} />
        </View>
      )}
      ListEmptyComponent={
        <Empty
          icon="heart-outline"
          title="Wishlist khali hai"
          text="Pasandida products par dil ka nishan dabayein."
          action={<Button title="Shop Now" onPress={() => router.push('/shop')} style={{ marginTop: 14 }} />}
        />
      }
    />
  );
}
