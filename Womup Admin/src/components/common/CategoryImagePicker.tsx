import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Upload, Link as LinkIcon, Image as ImageIcon, AlertCircle } from 'lucide-react-native';

const API_BASE_URL = 'https://womup-app-uquz.onrender.com';

const BRAND = {
  pink: '#FF3B98',
  softPink: '#FFF1F7',
  navy: '#071B52',
  slate: '#64748B',
  border: '#CBD5E1',
  red: '#EF4444',
};

interface CategoryImagePickerProps {
  value: string;
  onChange: (url: string) => void;
  bgColor?: string;
}

export const CategoryImagePicker: React.FC<CategoryImagePickerProps> = ({
  value,
  onChange,
  bgColor = '#F8FAFC',
}) => {
  const [mode, setMode] = useState<'upload' | 'link'>(value ? 'link' : 'upload');
  const [uploading, setUploading] = useState(false);
  const [localPreview, setLocalPreview] = useState('');
  const [error, setError] = useState<string | null>(null);

  const previewUri = localPreview || value;

  const handlePickUpload = async () => {
    setError(null);

    if (Platform.OS !== 'web') {
      try {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setError('Photo library permission is required to upload an image.');
          return;
        }
        const picked = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.85,
        });
        if (picked.canceled || !picked.assets?.[0]) return;
        const asset = picked.assets[0];
        setLocalPreview(asset.uri);
        setUploading(true);

        const formData = new FormData();
        formData.append('file', {
          uri: asset.uri,
          type: asset.mimeType || 'image/jpeg',
          name: asset.fileName || 'category.jpg',
        } as any);

        const res = await fetch(`${API_BASE_URL}/api/v1/media/upload?folder=wormup/categories`, {
          method: 'POST',
          body: formData,
        });
        const json = await res.json();
        const uploadedUrl = json?.data?.secureUrl || json?.data?.url;
        if (json?.success && uploadedUrl) {
          onChange(uploadedUrl);
          setLocalPreview('');
        } else {
          throw new Error(json?.message || 'Upload failed');
        }
      } catch (err: any) {
        setError(err?.message || 'Upload failed. Please try again.');
        setLocalPreview('');
      } finally {
        setUploading(false);
      }
      return;
    }

    if (typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/jpeg,image/png,image/webp,image/jpg,image/gif';
      input.onchange = async (e: any) => {
        const file = e.target?.files?.[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
          setError('Maximum allowed image size is 5MB.');
          return;
        }

        const reader = new FileReader();
        reader.onload = () => setLocalPreview(reader.result as string);
        reader.readAsDataURL(file);

        try {
          setUploading(true);
          const formData = new FormData();
          formData.append('file', file);
          const res = await fetch(`${API_BASE_URL}/api/v1/media/upload?folder=wormup/categories`, {
            method: 'POST',
            body: formData,
          });
          const json = await res.json();
          const uploadedUrl = json?.data?.secureUrl || json?.data?.url;
          if (json?.success && uploadedUrl) {
            onChange(uploadedUrl);
            setLocalPreview('');
          } else {
            throw new Error(json?.message || 'Upload failed');
          }
        } catch (err: any) {
          setError(err?.message || 'Upload failed. Please try again.');
          setLocalPreview('');
        } finally {
          setUploading(false);
        }
      };
      input.click();
    }
  };

  return (
    <View style={styles.wrap}>
      {/* Mode Toggle: Upload vs Link */}
      <View style={styles.toggleRow}>
        <TouchableOpacity
          style={[styles.toggleBtn, mode === 'upload' && styles.toggleBtnActive]}
          onPress={() => setMode('upload')}
          activeOpacity={0.8}
        >
          <Upload size={13} color={mode === 'upload' ? '#FFFFFF' : BRAND.navy} />
          <Text style={[styles.toggleText, mode === 'upload' && styles.toggleTextActive]}>
            Upload Image
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.toggleBtn, mode === 'link' && styles.toggleBtnActive]}
          onPress={() => setMode('link')}
          activeOpacity={0.8}
        >
          <LinkIcon size={13} color={mode === 'link' ? '#FFFFFF' : BRAND.navy} />
          <Text style={[styles.toggleText, mode === 'link' && styles.toggleTextActive]}>
            Image Link
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.contentRow}>
        <View style={[styles.previewBox, { backgroundColor: bgColor }]}>
          {uploading ? (
            <ActivityIndicator size="small" color={BRAND.pink} />
          ) : previewUri ? (
            <Image source={{ uri: previewUri }} style={styles.previewImg} resizeMode="cover" />
          ) : (
            <ImageIcon size={24} color="#94A3B8" />
          )}
        </View>

        <View style={{ flex: 1, gap: 6 }}>
          {mode === 'upload' ? (
            <TouchableOpacity
              style={[styles.uploadBox, uploading && { opacity: 0.7 }]}
              onPress={handlePickUpload}
              disabled={uploading}
              activeOpacity={0.85}
            >
              <Upload size={16} color={BRAND.pink} />
              <Text style={styles.uploadTitle}>
                {uploading ? 'Uploading to Cloudinary...' : 'Click to Upload Image'}
              </Text>
              <Text style={styles.uploadSub}>PNG, JPG, WEBP up to 5MB</Text>
            </TouchableOpacity>
          ) : (
            <TextInput
              style={styles.urlInput}
              placeholder="https://res.cloudinary.com/... or image link"
              placeholderTextColor="#94A3B8"
              value={value}
              onChangeText={(t) => {
                setError(null);
                onChange(t);
              }}
            />
          )}
        </View>
      </View>

      {error ? (
        <View style={styles.errorRow}>
          <AlertCircle size={13} color={BRAND.red} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BRAND.border,
    backgroundColor: '#FFFFFF',
  },
  toggleBtnActive: {
    backgroundColor: BRAND.pink,
    borderColor: BRAND.pink,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: BRAND.navy,
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewBox: {
    width: 68,
    height: 68,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  previewImg: {
    width: '100%',
    height: '100%',
  },
  uploadBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#F9A8D4',
    backgroundColor: BRAND.softPink,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 3,
  },
  uploadTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: BRAND.pink,
  },
  uploadSub: {
    fontSize: 11,
    color: BRAND.slate,
  },
  urlInput: {
    borderWidth: 1,
    borderColor: BRAND.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: BRAND.navy,
    backgroundColor: '#FFFFFF',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  errorText: {
    fontSize: 11,
    color: BRAND.red,
    fontWeight: '600',
  },
});
