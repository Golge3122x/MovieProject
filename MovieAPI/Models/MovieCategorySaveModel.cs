namespace MovieAPI.Models
{
    public class MovieCategorySaveModel
    {
        public int MovieID { get; set; }
        public int CategoryID { get; set; }
        public bool IsNew { get; set; }
        public int OldMovieID { get; set; }
        public int OldCategoryID { get; set; }
    }
}
