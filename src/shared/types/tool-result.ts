export type TextToolResponse = {
  content: Array<{
    type: "text";
    text: string;
  }>;
};
