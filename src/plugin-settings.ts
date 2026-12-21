export class PluginSettings {
  public excludedPaths: string[] = [];
  public inlineTagConversion: 'keep' | 'link' | 'remove' = 'link';
  public insertBodyLink = false;
  public parentPropertyName = 'broader';
  public shouldCommitBulkOperations = false;
  public suggestTrigger = '@';
  public tagFolderPath = 'Tags';
  public tagsPropertyName = 'keywords';
}
