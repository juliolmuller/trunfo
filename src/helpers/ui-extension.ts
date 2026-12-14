import { type SxProps, type Theme } from '@mui/material';
import { type SystemStyleObject } from '@mui/system';

export type MergedSxProps = Array<
  ((theme: Theme) => SystemStyleObject<Theme>) | boolean | SystemStyleObject<Theme>
>;

export function mergeSx(...sxList: Array<SxProps<Theme>>): MergedSxProps {
  return ([] as MergedSxProps).concat(...sxList);
}
