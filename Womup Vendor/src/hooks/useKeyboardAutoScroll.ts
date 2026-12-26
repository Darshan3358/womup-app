import { useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, TextInput } from 'react-native';

export function useKeyboardAutoScroll() {
  const scrollViewRef = useRef<any>(null);
  const scrollYRef = useRef(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent as any, (e: any) => {
      const kbH = e?.endCoordinates?.height || 280;
      setKeyboardHeight(kbH);

      setTimeout(() => {
        const stateApi = (TextInput as any).State;
        const focused =
          stateApi && stateApi.currentlyFocusedInput ? stateApi.currentlyFocusedInput() : null;
        if (focused && typeof focused.measureInWindow === 'function') {
          focused.measureInWindow((_x: number, y: number, _w: number, h: number) => {
            const winH = Dimensions.get('window').height;
            const visibleBottom = winH - kbH - 28;
            if (y + h > visibleBottom) {
              const delta = y + h - visibleBottom;
              const sv = scrollViewRef.current;
              if (sv && typeof sv.scrollTo === 'function') {
                sv.scrollTo({
                  y: Math.max(0, scrollYRef.current + delta),
                  animated: true,
                });
              }
            }
          });
        }
      }, 80);
    });

    const hideSub = Keyboard.addListener(hideEvent as any, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return { scrollViewRef, scrollYRef, keyboardHeight };
}
