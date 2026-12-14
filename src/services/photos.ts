import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File, Paths } from 'expo-file-system';

export async function selectPhoto(camera: boolean) {
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
    throw new Error('Permite el uso de la cámara en Ajustes o elige una foto de la galería.');
  }
  const options: Picker.ImagePickerOptions = {mediaTypes:['images'], quality:0.9, exif:false};
  const result = camera ? await Picker.launchCameraAsync(options) : await Picker.launchImageLibraryAsync(options);
  if (result.canceled) return;
  const asset = result.assets[0]!;
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height)>1152) context.resize(asset.width > asset.height ? {width:1152} : {height:1152});
  try {
    const rendered = await context.renderAsync();
    try {
      const jpeg = await rendered.saveAsync({compress:0.72,format:SaveFormat.JPEG,base64:true});
      const file = new File(jpeg.uri);
      if (file.exists && jpeg.uri.startsWith(Paths.cache.uri)) file.delete();
      if (!jpeg.base64 || jpeg.base64.length > 1600000) throw new Error('Prueba con una foto de menor tamaño.');
      return jpeg.base64;
    } finally { rendered.release(); }
  } finally {
    context.release();
    if (asset.uri.startsWith(Paths.cache.uri)) {
      const copy = new File(asset.uri);
      if (copy.exists) copy.delete();
    }
  }
}
