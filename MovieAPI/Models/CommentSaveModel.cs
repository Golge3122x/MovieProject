namespace MovieAPI.Models
{
    using System.ComponentModel.DataAnnotations;

    public class CommentSaveModel
    {
        public int CommentID { get; set; }
        public int MovieID { get; set; }
        [Required, MaxLength(100)]
        public string CommentTitle { get; set; } = string.Empty;
        [Required]
        public string Comment { get; set; } = string.Empty;
    }
}
