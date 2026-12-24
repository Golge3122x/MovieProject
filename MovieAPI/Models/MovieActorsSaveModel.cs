namespace MovieAPI.Models
{
    public class MovieActorsSaveModel
    {
        public int ActorID { get; set; }
        public int MovieID { get; set; }
        public string CharacterName { get; set; } = string.Empty;
        public bool IsNew { get; set; }
        public int OldMovieID { get; set; }
        public int OldActorID { get; set; }
    }
}
