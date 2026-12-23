namespace MovieAPI.Models
{
    public class CommentSaveModel
    {
        public int CommentID { get; set; }
        public int MovieID { get; set; }
        public string CommentTitle { get; set; } = string.Empty;
        public string Comment { get; set; } = string.Empty;
    }
}
