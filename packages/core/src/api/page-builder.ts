import type {
  GuideModel,
  ImageFrameModel,
  RectangleFrameModel,
  TextFrameModel
} from '../model/entities';
import type {
  GuideOptions,
  ImageFrameOptions,
  RectangleOptions,
  TextFrameOptions
} from '../model/types';

export interface PageBuilder {
  addTextFrame(options: TextFrameOptions): this;
  addRectangle(options: RectangleOptions): this;
  addImageFrame(options: ImageFrameOptions): this;
  addGuide(options: GuideOptions): this;
  getTextFrames(): readonly TextFrameModel[];
  getRectangles(): readonly RectangleFrameModel[];
  getImageFrames(): readonly ImageFrameModel[];
  getGuides(): readonly GuideModel[];
}
